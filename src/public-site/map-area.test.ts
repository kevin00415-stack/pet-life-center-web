import {expect,test} from 'vitest'
import {areaView} from './map-area'
import {taiwanDistricts} from './taiwan-districts'
test('empty results still have local views for cities and all 368 districts',()=>{
 expect(areaView('')).toBeNull()
 expect(areaView('新北市')).toEqual({lat:25.012,lng:121.465,zoom:10})
 expect(areaView('新北市','板橋區')?.zoom).toBe(12)
 expect(areaView('新北市','未知')).toEqual(areaView('新北市'))
 for (const [city,names] of Object.entries(taiwanDistricts)) {
  expect(areaView(city)).toBeTruthy()
  for (const name of names) {
   const view = areaView(city,name)!
   expect(view).not.toEqual(areaView(city))
   expect(view.lat).toBeGreaterThan(21)
   expect(view.lng).toBeGreaterThan(118)
  }
 }
})
