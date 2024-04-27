import { Router } from "express";
import { MakeCallAction } from "../../../../use-cases/call/make-call-action";
import { ProvideCallInstructionAction } from "../../../../use-cases/call/provide-call-instructions-action";
import { HandleCallEndingAction } from "../../../../use-cases/call/handle-call-ending-action";
import { HandleTranscriptComplete } from "../../../../use-cases/call/handle-transcript-complete-action";
import { HandleStatusCallbackAction } from "../../../../use-cases/call/handle-status-callback-action";

const router = Router();

// Route to initiate a call
router.post("/calls/make-call", async (req, res) => {
  const action = new MakeCallAction();
  await action.execute(req.body);
  return res.send({ status: "OK" });
});

// Route to handle Twilio's request when making outbound call
router.post("/calls/call-initiation", (req, res) => {
  const payload = req.body;
  const action = new ProvideCallInstructionAction();
  const instructions = action.execute(payload);
  res.type("text/xml");
  return res.send(instructions);
});

// Route to handle Twilio's request when making outbound call
router.post("/calls/status-callback", (req, res) => {
  const payload = req.body;
  const action = new HandleStatusCallbackAction();
  const instructions = action.execute(payload);
  res.type("text/xml");
  return res.send(instructions);
});

// Route to handle recording completion
router.post("/calls/recording-complete", async (req, res) => {
  const payload = req.body;
  const action = new HandleCallEndingAction();
  await action.execute(payload);
  res.sendStatus(200);
});

router.post("/calls/gladia/transcript-callback", async (req, res) => {
  const transcript = req.body;
  let reccordId;
  if (typeof req.query.reccordId === "string") {
    reccordId = req.query.reccordId;
  } else throw new Error("recordId not found in url query");
  const action = new HandleTranscriptComplete();
  await action.execute(transcript, reccordId);
  res.sendStatus(200);
});

export default router;
