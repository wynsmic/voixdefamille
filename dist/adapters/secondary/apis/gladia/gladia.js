"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GladiaApi = void 0;
const axios_1 = __importDefault(require("axios"));
const fs_1 = __importDefault(require("fs"));
const form_data_1 = __importDefault(require("form-data"));
class GladiaApi {
    static async sendRecordForTranscription(request) {
        const response = await (0, axios_1.default)({
            url: `${_a.gladiaApiUrl}/v2/transcription`,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-gladia-key': _a.apiKey,
            },
            data: request,
        });
        return response.data;
    }
    ;
}
exports.GladiaApi = GladiaApi;
_a = GladiaApi;
GladiaApi.gladiaApiUrl = process.env.GLADIA_API_URL;
GladiaApi.apiKey = process.env.GLADIA_API_KEY;
GladiaApi.uploadFile = async (filePath) => {
    const formData = new form_data_1.default();
    formData.append('audio', fs_1.default.createReadStream(filePath));
    const response = await (0, axios_1.default)({
        url: 'https://api.gladia.io/v2/upload',
        method: 'POST',
        headers: {
            'Content-Type': 'multipart/form-data',
            'x-gladia-key': _a.apiKey,
        },
        data: formData,
    });
    return response.data;
};
//# sourceMappingURL=gladia.js.map