import { expect, it } from 'vitest'
import { ownerResponse, parseOwnerIdentity } from './owner-access'

it.each([401,403,503])('handles an non-JSON login response with status %i without treating it as an authenticated session',async status=>{
  await expect(ownerResponse(new Response('<html>Access challenge</html>',{status}))).rejects.toMatchObject({status})
})
it('does not interpret the local SPA fallback as a login',async()=>{
  await expect(ownerResponse(new Response('<html>App shell</html>'))).rejects.toMatchObject({status:503})
})
it('accepts only a live admin session and rejects forged role/expired response shapes',()=>{
  const user={email:'admin@example.test',role:'admin',expiresAt:Date.now()+10000,csrfToken:'c'.repeat(43)}
  expect(parseOwnerIdentity({authenticated:true,user})).toEqual(user)
  for(const bad of [null,{}, {authenticated:false,user},{authenticated:true,user:{...user,csrfToken:undefined}},{authenticated:true,user:{...user,csrfToken:'forged'}},{authenticated:true,user:{...user,role:'member'}},{authenticated:true,user:{...user,expiresAt:1}},{authenticated:true,user:{...user,expiresAt:Date.now()+86400000}}]) expect(()=>parseOwnerIdentity(bad)).toThrow()
})
