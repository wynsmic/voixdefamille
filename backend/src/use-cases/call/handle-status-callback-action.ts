import { Logger } from "../../infrastructure/logger";


export class HandleStatusCallbackAction {
  private logger = new Logger();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public async execute(payload: any) {
    this.logger.info({component: 'ProvideCallInstructionAction', message: `Call status received: ${payload.status ?? JSON.stringify(payload)}`})
  }
}
