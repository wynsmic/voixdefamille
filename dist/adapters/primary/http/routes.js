"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerRoutes = void 0;
const make_call_1 = require("../../../use-cases/make-call");
const provide_call_instructions_1 = require("../../../use-cases/provide-call-instructions");
const handle_call_ending_1 = require("../../../use-cases/handle-call-ending");
const handle_transcript_created_1 = require("../../../use-cases/handle-transcript-created");
const registerRoutes = (app) => {
    app.get("/hb", async (req, res) => {
        res.send({ status: "OK" });
    });
    // Route to initiate a call
    app.post("/make-call", async (req, res) => {
        const action = new make_call_1.MakeCallAction();
        await action.execute();
        res.send({ status: "OK" });
    });
    // Route to handle Twilio's request when making outbound call
    app.post("/call-initiation", (req, res) => {
        const action = new provide_call_instructions_1.ProvideCallInstructionAction();
        const instructions = action.execute();
        res.type("text/xml");
        res.send(instructions);
    });
    // Route to handle recording completion
    app.post("/recording-complete", (req, res) => {
        const payload = req.body;
        const action = new handle_call_ending_1.HandleCallEndingAction();
        action.execute(payload);
        res.sendStatus(200);
    });
    app.post("/gladia/transcript-callback", (req, res) => {
        const transcript = req.body;
        const action = new handle_transcript_created_1.HandleTranscriptCreated();
        action.execute(transcript);
        res.sendStatus(200);
    });
};
exports.registerRoutes = registerRoutes;
//# sourceMappingURL=routes.js.map