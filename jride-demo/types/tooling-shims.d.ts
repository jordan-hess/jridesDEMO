declare module "vitest" {
  export const describe: (...args: any[]) => any;
  export const it: (...args: any[]) => any;
  export const expect: (...args: any[]) => any;
}

declare module "vitest/config" {
  export function defineConfig(config: any): any;
}

declare module "@playwright/test" {
  export const test: any;
  export const expect: any;
  export function defineConfig(config: any): any;
}
