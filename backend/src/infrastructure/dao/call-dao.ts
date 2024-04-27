import { Call, I_CallSnapshot } from "../../domain/entities/call";
import { User } from "../../domain/entities/user";
import { MongoDBClient } from "../persistance/mongodb/client";
import { CollectionEnum } from "../persistance/mongodb/colection-enum";

export class CallDAO {
  private mongoCollection =
    MongoDBClient.getInstance().getCollection<I_CallSnapshot>(
      CollectionEnum.CALLS
    );

  insertOne = async (call: Call) => {
    this.mongoCollection.insertOne(call.snapshot());
  };

  findOne = async (query: Partial<I_CallSnapshot>) => {
    const data = await this.mongoCollection.findOne(query);
    if (!data) {
      throw new Error("Document not found");
    }
    return new Call({
      ...data,
      to: new User(data.to),
      from: new User(data.from),
    });
  };

  updateOneCall = async (call: Call) => {
    await this.mongoCollection.findOneAndReplace(
      { id: call.id },
      call.snapshot()
    );
  };
}
