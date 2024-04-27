import { v4 } from "uuid";
import { Call } from "./call";
import { I_User, User } from "./user";

export interface I_project {
  id?: string;
  name: string;
  calls?: Call[];
  createdAt?: number;
  updatedAt?: number;
  deletedAt?: number;
  who: User;
}

export type I_ProjectSnapshot = Omit<I_project, "who" > & {
  who: I_User;
};

export class Project {
  private id: string;
  private name: string;
  private calls: Call[];
  private createdAt: number;
  private updatedAt?: number;
  private deletedAt?: number;
  readonly who: User;

  constructor(data: I_project) {
    this.id = data.id ?? v4();
    this.name = data.name;
    this.calls = data.calls ?? [];
    this.createdAt = data.createdAt ?? Math.floor(Date.now() / 1000);
    this.updatedAt = data.updatedAt;
    this.deletedAt = data.deletedAt;
    this.who = data.who;
  }

  snapshot() {
    return {
      id: this.id,
      name: this.name,
      calls: this.calls,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      deletedAt: this.deletedAt,
      who: this.who.snapshot(),
    };
  }
}
