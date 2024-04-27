import { ProjectDAO } from "../../infrastructure/dao/project-dao";
import { Logger } from "../../infrastructure/logger";

export class GetProjectsListAction {
  private logger = new Logger();
  public async execute() {
    return await new ProjectDAO().findMany({});
  }
}
