import { parse, stringify } from 'lossless-json'

export function readJson(value: string): unknown {
  return parse(value, undefined, number => {
    const parsed = Number(number)
    if (/^-?\d+$/.test(number) && !Number.isSafeInteger(parsed)) return BigInt(number)
    return parsed
  })
}

export function writeJson(value: unknown) {
  return stringify(value)
}
