import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LOCAL_AD_IMAGE_LIMIT, LocalAdImageStore, validateLocalAdImage } from './owner-ad-images'
import { AdCard } from './HomepageAds'
import { defaultAds, parseAd } from './homepage-ads'
const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])
const jpeg = new Uint8Array([255,216,255,...Array(13).fill(0)])
const webp = new TextEncoder().encode('RIFF0000WEBPVP8 ')
const file = (name='photo.png', type='image/png', bytes=png) => new File([bytes],name,{type})
const bitmap = () => ({width:640,height:320,close:vi.fn()})
beforeEach(()=>{
  vi.stubGlobal('createImageBitmap',vi.fn(async()=>bitmap()))
  let sequence=0
  vi.spyOn(URL,'createObjectURL').mockImplementation(()=> 'blob:local-'+(++sequence))
  vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{})
})
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
describe('local image validation',()=>{
 it.each([['photo.png','image/png',png],['photo.JPG','image/jpeg',jpeg],['photo.jpeg','',jpeg],['photo.webp','image/webp',webp]] as const)('accepts decoded %s',async(name,type,bytes)=>{
  expect(await validateLocalAdImage(file(name,type,bytes))).toMatchObject({width:640,height:320})
 })
 it.each([['file.svg','image/svg+xml',png],['photo.png','text/html',png],['photo.jpg','image/jpeg',png],['fake.png','image/png',new TextEncoder().encode('<script>not an image</script>')]] as const)('rejects invalid type or signature %s',async(name,type,bytes)=>{
  await expect(validateLocalAdImage(file(name,type,bytes))).rejects.toThrow()
  expect(createImageBitmap).not.toHaveBeenCalled()
 })
 it('rejects empty/oversized files before decoding and accepts the exact byte limit',async()=>{
  await expect(validateLocalAdImage(file('empty.png','image/png',new Uint8Array()))).rejects.toThrow('空檔案')
  await expect(validateLocalAdImage(file('large.png','image/png',new Uint8Array(LOCAL_AD_IMAGE_LIMIT+1)))).rejects.toThrow('5 MB')
  expect(createImageBitmap).not.toHaveBeenCalled()
  const bytes=new Uint8Array(LOCAL_AD_IMAGE_LIMIT);bytes.set(png)
  expect((await validateLocalAdImage(file('max.png','image/png',bytes))).type).toBe('image/png')
 })
 it('rejects corrupt pixels and oversized dimensions without leaking decoded bitmaps',async()=>{
  vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error('decoder failure'))
  await expect(validateLocalAdImage(file())).rejects.toThrow('無法讀取')
  const decoded={width:8193,height:100,close:vi.fn()}
  vi.mocked(createImageBitmap).mockResolvedValueOnce(decoded as unknown as ImageBitmap)
  await expect(validateLocalAdImage(file())).rejects.toThrow('8192px')
  expect(decoded.close).toHaveBeenCalledOnce()
 })
})
describe('isolated local image lifetime',()=>{
 it('keeps desktop/mobile/other slots separate and replaces only the chosen image',async()=>{
  const store=new LocalAdImageStore()
  const desktop=await store.choose('hero-2','imageUrl',file())
  const mobile=await store.choose('hero-2','mobileImageUrl',file('mobile.png'))
  const other=await store.choose('hero-3','imageUrl',file('other.png'))
  await store.choose('hero-2','imageUrl',file('replacement.png'))
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(desktop!.url)
  expect(store.get('hero-2','mobileImageUrl')).toBe(mobile)
  expect(store.get('hero-3','imageUrl')).toBe(other)
  store.cancel('hero-2','imageUrl')
  expect(store.get('hero-2','imageUrl')).toBeUndefined()
  expect(store.get('hero-2','mobileImageUrl')).toBe(mobile)
  store.clearSlot('hero-2')
  expect(store.hasSlot('hero-2')).toBe(false)
  expect(store.get('hero-3','imageUrl')).toBe(other)
  store.clear()
  expect(store.size).toBe(0)
  expect(URL.revokeObjectURL).toHaveBeenCalledTimes(4)
 })
 it('retains the previous preview after invalid replacement',async()=>{
  const store=new LocalAdImageStore()
  const original=await store.choose('hero-2','imageUrl',file())
  await expect(store.choose('hero-2','imageUrl',file('bad.svg','image/svg+xml'))).rejects.toThrow()
  expect(store.get('hero-2','imageUrl')).toBe(original)
  expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  store.clear()
 })
 it('does not let a slow earlier file overwrite a newer selection',async()=>{
  let release!:(value:ImageBitmap)=>void
  vi.mocked(createImageBitmap).mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}))
  const store=new LocalAdImageStore()
  const first=store.choose('hero-2','imageUrl',file('first.png'))
  await vi.waitFor(()=>expect(release).toBeTypeOf('function'))
  const second=await store.choose('hero-2','imageUrl',file('second.png'))
  release(bitmap() as unknown as ImageBitmap)
  expect(await first).toBeNull()
  expect(store.get('hero-2','imageUrl')).toBe(second)
  expect(URL.createObjectURL).toHaveBeenCalledOnce()
  store.clear()
 })
 it('cancels in-flight decoding during clear/unmount without creating a blob URL',async()=>{
  let release!:(value:ImageBitmap)=>void
  vi.mocked(createImageBitmap).mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}))
  const store=new LocalAdImageStore()
  const pending=store.choose('hero-2','imageUrl',file())
  await vi.waitFor(()=>expect(release).toBeTypeOf('function'))
  store.clear()
  release(bitmap() as unknown as ImageBitmap)
  expect(await pending).toBeNull()
  expect(store.size).toBe(0)
  expect(URL.createObjectURL).not.toHaveBeenCalled()
 })
 it('renders local files only in the explicit owner preview, without changing saved URLs',()=>{
  const draft={...defaultAds[0]}
  const images={desktop:'blob:local-desktop',mobile:'blob:local-mobile'}
  expect(renderToStaticMarkup(<AdCard ad={draft} previewMode="desktop" previewImages={images}/>)).toContain('src="blob:local-desktop"')
  expect(renderToStaticMarkup(<AdCard ad={draft} previewMode="mobile" previewImages={images}/>)).toContain('src="blob:local-mobile"')
  expect(renderToStaticMarkup(<AdCard ad={draft} previewImages={images}/>)).not.toContain('src="blob:')
  expect(renderToStaticMarkup(<AdCard ad={draft} previewMode="mobile" previewImages={{desktop:images.desktop}}/>)).toContain('src="blob:local-desktop"')
  expect(draft.imageUrl).toBe('')
  expect(()=>parseAd({...draft,imageUrl:images.desktop})).toThrow()
 })
})

