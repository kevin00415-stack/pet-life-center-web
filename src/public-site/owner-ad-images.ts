export type AdImageField = 'imageUrl' | 'mobileImageUrl'
export const LOCAL_AD_IMAGE_LIMIT = 5 * 1024 * 1024
export interface LocalAdImage {
  file: File
  url: string
  type: 'image/jpeg' | 'image/png' | 'image/webp'
  width: number
  height: number
}
export async function validateLocalAdImage(file: File): Promise<Pick<LocalAdImage, 'type' | 'width' | 'height'>> {
  if (!file.size) throw Error('圖片是空檔案，請重新選擇。')
  if (file.size > LOCAL_AD_IMAGE_LIMIT) throw Error('圖片不可超過 5 MB，原預覽已保留。')
  const extension = file.name.toLowerCase().match(/\.(jpe?g|png|webp)$/)?.[1]
  const expected = extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : extension ? 'image/' + extension : ''
  if (!expected || (file.type && file.type.toLowerCase() !== expected)) throw Error('請選擇 JPG、PNG 或 WebP 圖片，原預覽已保留。')
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const text = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b))
  const detected = bytes.length >= 16 && (
    [137,80,78,71,13,10,26,10].every((value, index) => bytes[index] === value) ? 'image/png'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? 'image/jpeg'
    : text(0,4) === 'RIFF' && text(8,12) === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(text(12,16)) ? 'image/webp' : null)
  if (detected !== expected) throw Error('圖片內容與副檔名不符，原預覽已保留。')
  let bitmap: ImageBitmap
  try { bitmap = await createImageBitmap(file) } catch { throw Error('無法讀取這張圖片，請選擇完整的圖片檔案。') }
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width > 8192 || bitmap.height > 8192) throw Error('圖片寬高各不可超過 8192px，原預覽已保留。')
    return { type: detected as LocalAdImage['type'], width: bitmap.width, height: bitmap.height }
  } finally { bitmap.close() }
}

// Files and object URLs stay only in memory, separate from the serializable ad contract.
export class LocalAdImageStore {
  private images = new Map<string, LocalAdImage>()
  private versions = new Map<string, number>()
  get size() { return this.images.size }
  get(slot: string, field: AdImageField) { return this.images.get(slot + ':' + field) }
  hasSlot(slot: string) { return !!(this.get(slot, 'imageUrl') || this.get(slot, 'mobileImageUrl')) }
  async choose(slot: string, field: AdImageField, file: File) {
    const key = slot + ':' + field
    const version = (this.versions.get(key) || 0) + 1
    this.versions.set(key, version)
    let metadata: Awaited<ReturnType<typeof validateLocalAdImage>>
    try { metadata = await validateLocalAdImage(file) } catch (error) {
      if (this.versions.get(key) !== version) return null
      throw error
    }
    // A cancelled or slower previous selection must never overwrite the newest image.
    if (this.versions.get(key) !== version) return null
    const image = { ...metadata, file, url: URL.createObjectURL(file) }
    const previous = this.images.get(key)
    this.images.set(key, image)
    if (previous) URL.revokeObjectURL(previous.url)
    return image
  }
  cancel(slot: string, field: AdImageField) { this.remove(slot + ':' + field) }
  clearSlot(slot: string) { for (const key of this.versions.keys()) if (key.startsWith(slot + ':')) this.remove(key) }
  clear() { for (const key of this.versions.keys()) this.remove(key) }
  private remove(key: string) {
    this.versions.set(key, (this.versions.get(key) || 0) + 1)
    const image = this.images.get(key)
    if (image) URL.revokeObjectURL(image.url)
    this.images.delete(key)
  }
}

