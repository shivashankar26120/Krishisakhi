# Krishi Sakhi demo

Use the existing Windows Python and Node environments and the normal PostgreSQL service.
Run commands from the project root. Do not re-seed or migrate an existing working database for these changes.

## Select chat before starting

- Set CHAT_MODE=gemini in server/.env to try Gemini first. On quota errors, timeouts, empty or interrupted replies, the same question goes to FastAPI automatically. The next question tries Gemini again. Safety blocks are not retried.
- Set CHAT_MODE=rag to skip Gemini completely. Restart Express and FastAPI after editing server/.env.
- Keep FastAPI running in both modes. The first fallback loads the local index and embedding model. Kannada translation loads on the first Kannada RAG request. Allow extra time on the first question.
- When hosted Qwen is unavailable, the app can return a matching local record directly. Weak matches ask for more details. The LLM warning concerns remote generation only. To choose an available Hugging Face chat model explicitly, use RAG_HF_MODEL in the FastAPI process environment and check provider billing first.
- For Gemini, use a fresh key from Google AI Studio with free-tier quota. Run `python chat_mode.py gemini` in a local terminal. The prompt hides the key. If a key already exists in server/.env it is reused. Replace a revoked key there first.
- This check makes two API requests. It saves the key and mode to the ignored server/.env only on success. Review both answers. Skip payment prompts if you only want free access. Usage on a paid project can incur charges.
- HTTP_400 or HTTP_403 can indicate a key or access problem. Check project status and model availability for HTTP_404. For HTTP_429 check quota and retry later. ENOTFOUND means the hostname could not be resolved.
- For manual configuration, set CHAT_MODE to rag or gemini in server/.env. GEMINI_MODEL defaults to gemini-3.1-flash-lite. Restart both backend processes after changing modes. If deployed separately, set CHAT_MODE on both servers. Only Express needs GEMINI_API_KEY.
- Gemini receives the latest question and up to eight recent messages, including provisional disease names. No photo bytes are sent to Gemini. Use non-sensitive demo questions. RAG uses local retrieval and may use remote Hugging Face generation.

## Start the existing app

Open three PowerShell terminals at the project root.

1. `Set-Location backend` then `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`
2. `Set-Location server` then `npm.cmd start`
3. `Set-Location frontend` then `npm.cmd run dev`

Check http://127.0.0.1:8000/health and http://localhost:3001/health before opening http://localhost:5173.
If Express stops at database connection, check the original PostgreSQL service and DATABASE_URL.
Use Ctrl+C in each terminal to stop. The servers need to be started again after a laptop restart.

## Rehearsal

1. Sign in. Start a chat. Leave the interface in English and ask “ಟೊಮೇಟೊ ಬೆಳೆಗೆ ನೀರು ಯಾವಾಗ ಕೊಡಬೇಕು?” Then ask “How do I conserve soil moisture?”
2. Use Chrome on localhost or HTTPS, allow microphone access and select the spoken language beside Mic. Review the transcript before sending. After a dictated question, Piper reads the reply automatically. Press Stop to silence it. Typed questions and reopened conversations stay silent. On first startup the server downloads the Kannada voice into the Hugging Face cache. Check http://127.0.0.1:8000/api/voice/status for readiness. Type if recognition is unavailable. The browser may send audio to its recognition provider.
3. Use a known maize, potato, tomato or grape leaf photograph. Run one analysis before the judges arrive to warm up TensorFlow. Try a photo without a caption first. Follow up with “How can I prevent this from spreading?”
4. The model has 21 classes and can misclassify unrelated images. Grad-CAM highlights areas influencing the score. It cannot establish a diagnosis. Check the crop, symptoms and current local label with an agronomist. The medicine examples are references only.
5. Reopen the conversation. The diagnosis and guidance are available again, while the original photo and overlay stay in the current view only.
6. Open Schemes, filter by irrigation and state, then reset. Check current eligibility on the linked official portal.

## Recovery

The local backup in scratch/Krishi-original-89d69b7.zip contains the 105 original Git-tracked files. The original Git commit starts with 89d69b7. Keep scratch private and out of Git.
Stop the app first. Run `python scratch/restore_original.py` to preview the rollback. Add `--apply` to restore this update only. It stops if any included source file has changed since the backup manifest was generated. It does not reset database rows, credentials or your local .env files.
