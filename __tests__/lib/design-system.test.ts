import { readFileSync } from "fs"
import { join } from "path"

describe("shadcn design system config", () => {
  const componentsJson = JSON.parse(
    readFileSync(join(__dirname, "../../components.json"), "utf8")
  ) as {
    style: string
    rsc: boolean
    tsx: boolean
    tailwind: {
      config: string
      css: string
      cssVariables: boolean
      prefix: string
    }
    aliases: Record<string, string>
  }

  it("points the CLI at the existing Tailwind 3 + CSS variable setup", () => {
    expect(componentsJson.style).toBe("new-york")
    expect(componentsJson.rsc).toBe(true)
    expect(componentsJson.tsx).toBe(true)
    expect(componentsJson.tailwind.config).toBe("tailwind.config.ts")
    expect(componentsJson.tailwind.css).toBe("app/globals.css")
    expect(componentsJson.tailwind.cssVariables).toBe(true)
    expect(componentsJson.tailwind.prefix).toBe("")
    expect(componentsJson.aliases.ui).toBe("@/components/ui")
    expect(componentsJson.aliases.utils).toBe("@/lib/utils")
  })

  it("declares a mobile viewport with safe-area coverage", () => {
    const layout = readFileSync(join(__dirname, "../../app/layout.tsx"), "utf8")
    expect(layout).toContain('viewportFit: "cover"')
    expect(layout).toContain('width: "device-width"')
  })

  it("does not rewrite the live theme tokens", () => {
    const css = readFileSync(join(__dirname, "../../app/globals.css"), "utf8")
    expect(css).toContain("--primary: 221.2 83.2% 53.3%;")
    expect(css).toContain("--foreground: 222.2 84% 4.9%;")
    expect(css).toContain("--radius: 0.5rem;")
    expect(css).not.toContain("@import \"tw-animate-css\"")
    expect(css).not.toContain("@theme")
  })
})
