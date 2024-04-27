import { I_ProjectSnapshot, I_project, Project } from "../../domain/entities/project";
import { User } from "../../domain/entities/user";
import { MongoDBClient } from "../persistance/mongodb/client";
import { CollectionEnum } from "../persistance/mongodb/colection-enum";

export class ProjectDAO {
  private mongoCollection =
    MongoDBClient.getInstance().getCollection<I_ProjectSnapshot>(CollectionEnum.CALLS);

  insertOne = async (project: Project) => {
    this.mongoCollection.insertOne(project.snapshot());
  };

  findOne = async (query: Partial<I_project>) => {
    const data = await this.mongoCollection.findOne(query);
    if (!data) {
      throw new Error("Document not found");
    }
    return new Project({
      ...data,
      who: new User(data.who)
    });
  };

  findMany = async (query: Partial<I_project>) => {
    const list = await this.mongoCollection.find(query).toArray();
    if (!list) {
      throw new Error("Documents not found");
    }
    return list.map(
      (item) =>
        new Project({
          ...item,
          who: new User(item.who),
        })
    );
  };
}
