import { Express } from "express";
import { MakeCallAction } from "../../../use-cases/make-call";
import { ProvideCallInstructionAction } from "../../../use-cases/provide-call-instructions";
import { HandleCallEndingAction } from "../../../use-cases/handle-call-ending";
import { HandleTranscriptCreated } from "../../../use-cases/handle-transcript-created";
export const registerRoutes = (app: Express) => {
  app.get("/hb", async (req, res) => {
    return res.send({ status: "OK" });
  });

  // Route to initiate a call
  app.post("/make-call", async (req, res) => {
    const action = new MakeCallAction();
    await action.execute();
    res.send({ status: "OK" });
  });

  // Route to handle Twilio's request when making outbound call
  app.post("/call-initiation", (req, res) => {
    const action = new ProvideCallInstructionAction();
    const instructions = action.execute();
    res.type("text/xml");
    return res.send(instructions);
  });

  // Route to handle recording completion
  app.post("/recording-complete", (req, res) => {
    const payload = req.body;
    const action = new HandleCallEndingAction();
    action.execute(payload);
    res.sendStatus(200);
  });

  app.post("/gladia/transcript-callback", (req, res) => {
    const transcript = req.body;
    const action = new HandleTranscriptCreated();
    action.execute(transcript);
    res.sendStatus(200);
  });
};
