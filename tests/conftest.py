import os
from pathlib import Path

import pytest

TEMP_DIR = Path(__file__).resolve().parent.parent / "artifacts" / "pw_tmp"
TEMP_DIR.mkdir(parents=True, exist_ok=True)

# Playwright creates playwright-artifacts-* in TEMP. The default Windows Temp
# directory on this machine is not writable, so always redirect it.
os.environ["TEMP"] = str(TEMP_DIR)
os.environ["TMP"] = str(TEMP_DIR)


@pytest.hookimpl(tryfirst=True)
def pytest_configure(config):
    TEMP_DIR.mkdir(parents=True, exist_ok=True)
    os.environ["TEMP"] = str(TEMP_DIR)
    os.environ["TMP"] = str(TEMP_DIR)
