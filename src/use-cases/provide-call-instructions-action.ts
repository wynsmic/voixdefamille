import { TwilioApi } from "../adapters/secondary/apis/twilios";
import { CallStatus } from "../domain/enums/call-status";
import { CallDAO } from "../infrastructure/dao/call";
import { MongoDBClient } from "../infrastructure/persistance/mongodb/client";


export interface TwilioRequestBody {
  CallSid: string;
  AccountSid: string;
  From: string;
  To: string;
  CallStatus: string;
  ApiVersion: string;
  Direction: string;
  ForwardedFrom?: string;
  CallerName?: string;
  ParentCallSid?: string;
  CallToken?: string;
}

export class ProvideCallInstructionAction {
  public async execute(payload: TwilioRequestBody) {
    await MongoDBClient.getInstance().connect();
    const dao = new CallDAO();
    const call = await dao.getCallById(payload.CallSid);

    await TwilioApi.initCall({ dialWith: (await call).getTo().getPhone() });
    call.setStatus(CallStatus.STARTED);
    dao.updateOneCall(call)
  }
}
