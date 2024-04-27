import { Router } from "express";
import { CreateProjectAction } from "../../../../use-cases/project/craete-project";
import { GetProjectsListAction } from "../../../../use-cases/project/get-projects-list";

const router = Router();

// Route to initiate a call
router.post("/", async (req, res) => {
  const action = new CreateProjectAction();
  await action.execute(req.body);
  return res.status(201).send({ status: "OK" });
});

// Route to handle Twilio's request when making outbound call
router.get("/", (req, res) => {
  const action = new GetProjectsListAction();
  const list = action.execute();
  return res.send(list);
});


export default router;
