import { Logger } from "../../../infrastructure/logger";
import OpenAI from "openai";

export class OpenIaApi {
  private logger = new Logger();
  private openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  async generateSummary(text: string) {
    try {
      const response = await this.openai.completions.create({
        model: "davinci-002",
        prompt: text,
        max_tokens: 1000, // Adjust this value to change the length of the summary
        temperature: 0.4, // Adjust this value for creativity vs accuracy (between 0 and 1)
        stop: ["\n", "."], // Stop the summary at the end of a sentence or a new line
      });

      const summary = response.choices[0].text.trim();

      return summary;
    } catch (error) {
      this.logger.error({
        component: "OpenIaApi",
        message: "Error generating summary",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: error as any,
      });
      return 'Error generating summary';
    }
  }

  async generateTitle(text: string) {
    try {
      const response = await this.openai.completions.create({
        model: "davinci-002",
        prompt: text,
        max_tokens: 1000,
        temperature: 0.6,
        stop: ["\n", "."],
      });

      const tittle = response.choices[0].text.trim();
      return tittle;
    } catch (error) {
      this.logger.error({
        component: "OpenIaApi",
        message: "Error generating tittle",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: error as any,
      });
      return 'Error generating tittle';
    }
  }
}
