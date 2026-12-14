import { describe, expect, it, vi } from "vitest";
import { copyTextToClipboard } from "./clipboard";

describe("panoya kopyalama yardımcısı", () => {
  it("güvenli bağlamda Clipboard API varsa doğrudan onu kullanır", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    await copyTextToClipboard("AGN123", {
      clipboard: { writeText },
      isSecureContext: true
    });

    expect(writeText).toHaveBeenCalledWith("AGN123");
  });

  it("Clipboard API yoksa textarea tabanlı yedek kopyalama kullanır", async () => {
    const textarea = {
      setAttribute: vi.fn(),
      style: {},
      value: "",
      select: vi.fn(),
      setSelectionRange: vi.fn()
    };
    const appendChild = vi.fn();
    const removeChild = vi.fn();
    const execCommand = vi.fn().mockReturnValue(true);

    await copyTextToClipboard("YNS99999", {
      clipboard: null,
      document: {
        body: { appendChild, removeChild },
        createElement: vi.fn().mockReturnValue(textarea),
        execCommand
      } as unknown as Document,
      isSecureContext: false
    });

    expect(textarea.value).toBe("YNS99999");
    expect(appendChild).toHaveBeenCalledWith(textarea);
    expect(textarea.select).toHaveBeenCalled();
    expect(textarea.setSelectionRange).toHaveBeenCalledWith(0, 8);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(removeChild).toHaveBeenCalledWith(textarea);
  });
});
