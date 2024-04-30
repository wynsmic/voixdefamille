import { Project } from "../../domain/entities/project";
import { I_User, User } from "../../domain/entities/user";
import { ProjectDAO } from "../../infrastructure/dao/project-dao";
import { Logger } from "../../infrastructure/logger";

export class CreateProjectAction {
  private logger = new Logger();
  public async execute({ name, who }: { name: string; who: I_User }) {
    const user = new User(who);
    const project = new Project({ name, who: user });
    this.logger.info({
      component: "CreateProjectAction",
      message: "Project has been created",
      data: { name, who },
    });
    await new ProjectDAO().insertOne(project);
    return project.snapshot();
  }
}
