// opencc-js ships no types. This is the one entry point the app uses.
declare module "opencc-js/cn2t" {
  export function Converter(options: { from: "cn"; to: "t" | "tw" | "twp" | "hk" }): (text: string) => string;
}
