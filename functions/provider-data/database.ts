// Minimal D1 contract owned by the website data layer; no Merchant implementation dependency.
export type Value=string|number|null
export interface Result {results:Record<string,unknown>[];meta:{changes:number}}
export interface Statement {bind(...values:Value[]):Statement;first<T>():Promise<T|null>;all<T=Record<string,unknown>>():Promise<{results:T[]}>;run():Promise<Result>}
export interface Database {prepare(sql:string):Statement;batch(statements:Statement[]):Promise<Result[]>}
