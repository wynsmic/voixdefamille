import { TwilioApi } from "../adapters/secondary/apis/twilios";
import { Call } from "../domain/entities/call";
import { User } from "../domain/entities/user";
import { Logger } from "../infrastructure/logger";
import { MongoDBClient } from "../infrastructure/persistance/mongodb/client";
import { CollectionEnum } from "../infrastructure/persistance/mongodb/colection-enum";

const me = new User({
  firstname: "mic",
  lastname: "w",
  phone: "+33683555022",
  id: "1",
});


const gmth = new User({
  firstname: "gmth",
  lastname: "m",
  phone: "+33674735874",
  id: "2",
});


/*const lily = new User({
  firstname: "lily",
  lastname: "p",
  phone: "+33682260060xx",
  id: "2",
});*/

export class MakeCallAction {
  private logger = new Logger();
  public async execute() {
    const call = new Call({to: gmth, from: me, });
    this.logger.info({
      component: "MakeCallAction",
      message: "Call request has been received!",
    });
    const callResponse = await TwilioApi.makeCall(call);
    call.setDialId(callResponse.sid)
    const callsCollection = MongoDBClient.getInstance().getCollection(CollectionEnum.CALLS)
    callsCollection.insertOne(call.snapshot())
    this.logger.info({
      component: "MakeCallAction",
      message: "Call startd",
    });
  }
}
