import { Express } from "express";
import { MakeCallAction } from "../../../use-cases/make-call-action";
import { ProvideCallInstructionAction } from "../../../use-cases/provide-call-instructions-action";
import { HandleCallEndingAction } from "../../../use-cases/handle-call-ending-action";
import { HandleTranscriptComplete } from "../../../use-cases/handle-transcript-complete-action";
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
    const payload  = req.body;
    const action = new ProvideCallInstructionAction();
    const instructions = action.execute(payload);
    res.type("text/xml");
    return res.send(instructions);
  });

  // Route to handle recording completion
  app.post("/recording-complete", async (req, res) => {
    const payload = req.body;
    const action = new HandleCallEndingAction();
    await action.execute(payload);
    res.sendStatus(200);
  });

  app.post("/gladia/transcript-callback", async (req, res) => {
    const transcript = req.body;
    let reccordId;
    if (typeof req.query.reccordId === "string") {
      reccordId = req.query.reccordId;
    } else throw new Error("recordId not found in url query");
    const action = new HandleTranscriptComplete();
    await action.execute(transcript, reccordId);
    res.sendStatus(200);
  });
};
