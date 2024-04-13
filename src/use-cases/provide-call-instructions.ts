import { TwilioApi } from "../adapters/secondary/apis/twilios";

const me = "+33683555022";


export class ProvideCallInstructionAction{
    public async execute (){
        console.log("Initiating call...");
        return TwilioApi.initCall({ dialWith: me });
    }
}