FROM ubuntu:24.04

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        supercollider-server \
        supercollider-language \
        supercollider-common \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /root/.local/share/SuperCollider/synthdefs

WORKDIR /project

ENTRYPOINT ["sclang"]
