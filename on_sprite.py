"""Run alongside close_knit.py and requirements.txt on a new Sprites 2 sandbox."""
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent


def run():
    os.environ.update(OMP_NUM_THREADS="1",OPENBLAS_NUM_THREADS="1",TOKENIZERS_PARALLELISM="false",
                      PIP_DISABLE_PIP_VERSION_CHECK="1",PYTHONDONTWRITEBYTECODE="1",UV_NO_PROGRESS="1")
    print("Toolkit", sys.version.split()[0], "sprite-env", bool(shutil.which("sprite-env")), flush=True)
    if sys.version_info<(3,11) or not shutil.which("sprite-env"):
        raise RuntimeError("Requires Python 3.11+ and Sprites 2")
    req = HERE/"requirements.txt"
    with tempfile.TemporaryDirectory(prefix="close-knit-") as temp:
        base=Path(temp)
        libs=base/"packages"
        uv=shutil.which("uv")
        if uv:
            installer=[uv,"pip","install","--python",sys.executable,"--no-cache"]
        else:
            installer=[sys.executable,"-m","pip","install","--no-cache-dir"]
        cmd=installer+["--only-binary",":all:","--index-url","https://pypi.org/simple","--target",str(libs),"-q","-r",str(req)]
        install=subprocess.run(cmd,text=True,capture_output=True,timeout=125)
        if install.returncode:
            print("Package installation failed",install.returncode)
            for line in install.stderr.splitlines()[:8]:
                if "http" not in line and "@" not in line:
                    print(line[:175])
            return install.returncode
        cat=base/"catalog.json"
        command=[sys.executable,"-B",str(HERE/"close_knit.py"),"--connector","close-knit-sky",
                 "--models",str(base/"weights"),"--catalog",str(cat),"--date","2026-12-30",
                 "--brief","My pen pal runs the marathon.","--brief","They want to travel across the world.",
                 "--brief","A tiny treasure for a collector.","--brief","A hug for someone who lives away from home.",
                 "--brief","The biggest tree in the city."]
        env=dict(os.environ,PYTHONPATH=str(libs))
        task=subprocess.run(command,cwd=base,env=env,capture_output=True,text=True,timeout=130)
        if task.returncode:
            print("Pairing failed",task.returncode)
            for line in task.stderr.splitlines()[-24:]:
                if not any(term in line.lower() for term in ("http://","https://","api_key","token=","bearer ")):
                    print(line[:170])
            return task.returncode
        print(task.stdout.strip())
        print("Catalog-SHA",hashlib.sha256(cat.read_bytes()).hexdigest(),flush=True)
        print("CATALOG_START")
        print(cat.read_text("utf8").strip())
        print("CATALOG_END")
    return 0


if __name__=="__main__":
    sys.exit(run())
