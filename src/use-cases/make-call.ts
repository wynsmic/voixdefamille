import { TwilioApi } from "../adapters/secondary/apis/twilios";

const me = "+33683555022";
//const gmth = "+33674735874";
const lily = "33682260060";


export class MakeCallAction{
    public async execute (){
        console.log("Call request has been received!");
        const call = await TwilioApi.makeCall({
          from: me,
          to: lily,
        });
        console.log(call.status);
    }
}