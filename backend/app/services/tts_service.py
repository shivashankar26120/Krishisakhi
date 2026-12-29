"""Local Piper speech. Only voice files are fetched. Reply text stays local."""
import io
import json
import logging
import threading
import wave
from functools import lru_cache
from pathlib import Path

from huggingface_hub import hf_hub_download

logger = logging.getLogger(__name__)
_VOICES = {
    "kn": "kn/kn_IN/google/medium/kn_IN-google-medium.onnx",
    "en": "en/en_US/lessac/medium/en_US-lessac-medium.onnx",
}
_download_lock = threading.Lock()
_speech_lock = threading.Lock()


def _language(path):
    config = json.loads(Path(path).read_text(encoding="utf-8"))
    # Some releases only specify the eSpeak language. Never trust a filename.
    voice = config.get("espeak", {}).get("voice") or config.get("language", {}).get("code", "")
    return voice.replace("_", "-").split("-")[0].lower()


def _paths(settings, lang, download=False):
    model = Path(settings.piper_voice_model_path)
    config = Path(settings.piper_voice_config_path)
    if model.is_file() and config.is_file() and _language(config) == lang:
        return model, config

    def cached(suffix):
        return Path(hf_hub_download(
            repo_id="rhasspy/piper-voices", filename=_VOICES[lang] + suffix,
            local_files_only=not download, token=False,
        ))

    config = cached(".json")
    if _language(config) != lang:
        raise ValueError("Incorrect Piper voice language")
    return cached(""), config


def _ready_paths(settings, lang):
    with _download_lock:
        try:
            return _paths(settings, lang)
        except FileNotFoundError:
            logger.info("Downloading %s Piper voice for local playback", lang)
            return _paths(settings, lang, download=True)


def prepare_kannada(settings):
    try:
        _ready_paths(settings, "kn")
        logger.info("Kannada Piper voice ready")
    except Exception as exc:
        logger.warning("Kannada voice unavailable (%s). Will retry on playback.", type(exc).__name__)


def get_status(settings):
    try:
        model, config = _paths(settings, "kn")
        return {"available": True, "missing_artifacts": [], "voice_model": str(model),
                "voice_config": str(config)}
    except Exception:
        return {"available": False, "missing_artifacts": [
            "Kannada Piper voice pending. Check internet access for the first download."
        ]}


@lru_cache(maxsize=2)
def _load(model, config):
    from piper import PiperVoice
    return PiperVoice.load(model, config_path=config)


def synthesize(text: str, settings) -> bytes:
    text = text.strip()
    if not text:
        raise ValueError("Empty speech text")
    lang = "kn" if any("\u0c80" <= c <= "\u0cff" for c in text) else "en"
    try:
        paths = _ready_paths(settings, lang)
        # Piper's eSpeak phonemizer shares voice state across threads.
        with _speech_lock:
            voice = _load(*paths)
            output = io.BytesIO()
            with wave.open(output, "wb") as wav:
                voice.synthesize_wav(text, wav)
            if output.tell() <= 44:
                raise ValueError("Empty WAV")
            return output.getvalue()
    except Exception as exc:
        logger.warning("Piper %s failed (%s)", lang, type(exc).__name__)
        raise RuntimeError("Piper voice unavailable. Check the voice download and retry.") from None
