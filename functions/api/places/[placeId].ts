// Retired: old Google IDs are never translated into government records.
export const onRequest = () => Response.json({error:'google_search_retired'},{status:410,headers:{'Cache-Control':'no-store'}})
