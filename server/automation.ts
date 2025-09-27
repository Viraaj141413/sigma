import puppeteer, { Browser, Page } from "puppeteer";
import { BrowserAction } from "@shared/schema";

export class BrowserAutomation {
  private browser: Browser | null = null;
  private page: Page | null = null;
  private currentUrl = "https://www.google.com";

  async initialize(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--disable-gpu-sandbox',
        '--disable-software-rasterizer',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=TranslateUI,VizDisplayCompositor',
        '--disable-ipc-flooding-protection',
        '--disable-extensions',
        '--disable-default-apps',
        '--disable-sync',
        '--disable-translate',
        '--hide-scrollbars',
        '--mute-audio',
        '--no-first-run',
        '--safebrowsing-disable-auto-update',
        '--single-process',
        '--window-size=1366,768',
        '--disable-web-security',
        '--disable-features=site-per-process',
        '--memory-pressure-off',
        '--max_old_space_size=4096'
      ],
      ignoreDefaultArgs: ['--disable-extensions', '--enable-automation'],
      timeout: 60000
    });
    
    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1366, height: 768 });
    await this.page.goto(this.currentUrl);
  }

  async executeAction(action: BrowserAction): Promise<{ success: boolean; message: string; screenshot?: string }> {
    if (!this.page) {
      return { success: false, message: "Browser not initialized" };
    }

    try {
      switch (action.type) {
        case "navigate":
          await this.page.goto(action.target!, { waitUntil: 'networkidle2' });
          this.currentUrl = action.target!;
          break;

        case "click":
          if (action.target!.startsWith("http")) {
            // If target looks like a URL, navigate instead
            await this.page.goto(action.target!, { waitUntil: 'networkidle2' });
            this.currentUrl = action.target!;
          } else {
            // Try to find element by various selectors
            await this.page.waitForSelector(action.target!, { timeout: 5000 });
            await this.page.click(action.target!);
          }
          break;

        case "type":
          if (action.target && action.value) {
            await this.page.waitForSelector(action.target, { timeout: 5000 });
            await this.page.type(action.target, action.value);
          }
          break;

        case "scroll":
          const direction = action.target || "down";
          await this.page.evaluate((dir) => {
            if (dir === "down") {
              window.scrollBy(0, window.innerHeight);
            } else if (dir === "up") {
              window.scrollBy(0, -window.innerHeight);
            }
          }, direction);
          break;

        case "wait":
          if (action.target && !isNaN(Number(action.target))) {
            // Use page.evaluate for better timing control within Puppeteer context
            await this.page.evaluate(async (delay) => {
              return new Promise(resolve => setTimeout(resolve, delay));
            }, Number(action.target));
          } else if (action.target) {
            await this.page.waitForSelector(action.target, { timeout: 10000 });
          }
          break;

        default:
          return { success: false, message: `Unknown action type: ${action.type}` };
      }

      // Take screenshot after action
      const screenshot = await this.page.screenshot({ 
        encoding: 'base64',
        fullPage: false 
      });

      this.currentUrl = this.page.url();

      return { 
        success: true, 
        message: `Successfully executed: ${action.description}`,
        screenshot: screenshot as string
      };
    } catch (error) {
      return { 
        success: false, 
        message: `Failed to execute ${action.description}: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }

  async getScreenshot(): Promise<string | null> {
    if (!this.page) return null;
    try {
      return await this.page.screenshot({ 
        encoding: 'base64',
        fullPage: false 
      }) as string;
    } catch (error) {
      console.error("Screenshot error:", error);
      return null;
    }
  }

  getCurrentUrl(): string {
    return this.currentUrl;
  }

  async cleanup(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }
}
