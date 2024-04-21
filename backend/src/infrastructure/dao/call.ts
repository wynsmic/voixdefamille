import { Call, I_CallSnapshot } from "../../domain/entities/call";
import { User } from "../../domain/entities/user";
import { MongoDBClient } from "../persistance/mongodb/client";
import { CollectionEnum } from "../persistance/mongodb/colection-enum";

export class CallDAO {
  private mongoCollection =
    MongoDBClient.getInstance().getCollection<I_CallSnapshot>(
      CollectionEnum.CALLS
    );

  findOneCall = async (query:Partial<I_CallSnapshot>) => {
    const callData = await this.mongoCollection.findOne(query);
    if (!callData) {
      throw new Error("Call not found");
    }
    return new Call({
      ...callData,
      to: new User(callData.to),
      from: new User(callData.from),
    });
  };

  updateOneCall = async (call: Call) => {
    await this.mongoCollection.findOneAndReplace(
      { id: call.id },
      call.snapshot()
    );
  };
}
