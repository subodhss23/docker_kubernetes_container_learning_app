export const LESSONS_CONTENT = {
  'm1-l1': {
    id: 'm1-l1',
    read: {
      lede: 'A container is a process with a very good disguise, not a small server.',
      body: [
        'The disguise is three kernel features: namespaces hide what the process can see, cgroups decide how much CPU and memory it gets, and a root filesystem assembled from image layers gives it something to read. There is no guest kernel and no boot sequence. That is why a container starts in milliseconds and why `uname -a` inside it reports the host kernel, not a tiny kernel of its own.',
        'This matters the moment you debug. A container cannot see the host process tree, but the host can see the container process. PID 1 inside the container is an ordinary process on the host with a different PID. When that process exits, the container exits. There is no init to reap zombies unless you brought one. So "the container crashed" usually means "the process I told it to run returned." Start there.'
      ],
      objectives: [
        'Prove from inside a running container that it shares the host kernel',
        'Read cgroup and namespace evidence instead of repeating the VM analogy',
        'Explain why PID 1 exiting ends the container with no crash handler'
      ],
      keyIdeas: [
        { title: 'Isolation is plumbing', body: 'Namespaces partition visibility; cgroups partition resources. Neither boots an operating system.' },
        { title: 'PID 1 is the contract', body: 'The container lives exactly as long as the entrypoint process. Signals go to that process, and zombies are its problem.' }
      ],
      artifact: {
        title: 'Container isolation evidence sheet',
        language: 'bash',
        code: `docker run -d --name ns-demo alpine:3.20 sleep 3600
docker exec ns-demo cat /proc/1/cgroup
docker exec ns-demo ps -o pid,ppid,comm
docker exec ns-demo uname -a
docker inspect --format '{{.State.Pid}}' ns-demo
ps -ef | grep ns-demo`,
        caption: 'This is the five-line proof you show someone who still thinks a container is a lightweight VM. The host PID is the tell.'
      }
    },
    lab: {
      brief: 'Start one container, then collect three independent pieces of evidence that it is a host process wearing namespaces. Do not trust the marketing diagram; trust /proc.',
      context: null,
      steps: [
        { text: 'Start a container that will stay alive long enough to inspect.', command: 'docker run -d --name ns-demo alpine:3.20 sleep 3600' },
        { text: 'Read the cgroup path and the process table from inside the container.', command: 'docker exec ns-demo cat /proc/1/cgroup' },
        { text: 'Ask Docker for the host PID, then find that same process on the host.', command: `docker inspect --format '{{.State.Pid}}' ns-demo` }
      ],
      checks: [
        { id: 'm1-l1-c1', label: 'Read the container cgroup evidence', type: 'command', pattern: 'docker exec ns-demo cat /proc/1/cgroup' },
        { id: 'm1-l1-c2', label: 'Resolve the container to a host PID', type: 'command', pattern: 'docker inspect.*ns-demo' }
      ],
      hints: [
        'You do not need root. Start with the process list inside the container.',
        'The cgroup path contains the container ID. Compare it with what docker ps shows.',
        'The host sees the sleep process. Its PID is not 1 on the host, and that is the whole point.'
      ],
      solution: [
        'docker run -d --name ns-demo alpine:3.20 sleep 3600',
        'docker exec ns-demo cat /proc/1/cgroup',
        `docker inspect --format '{{.State.Pid}}' ns-demo`,
        'ps -ef | grep ns-demo'
      ],
      debrief: 'You just proved the container is a process tree rooted in the host, fenced by namespaces and metered by cgroups. That framing pays off for the rest of the course: when a container dies, you are debugging a process, not an operating system. Next we look at the filesystem half of the disguise.'
    },
    quiz: {
      question: 'A teammate says a container is safe because it has its own kernel. What is the correct correction?',
      options: [
        'The kernel is copied into the writable layer at start',
        'It has a shared kernel; isolation comes from namespaces, cgroups, and capabilities',
        'It has a micro-VM kernel that only looks like the host kernel',
        'It runs a userspace kernel under the Docker daemon'
      ],
      answer: 1,
      explanation: 'Containers share the host kernel. The isolation boundary is a set of kernel features, not a hypervisor, which is also why a kernel exploit can cross the boundary.'
    }
  },
  'm1-l2': {
    id: 'm1-l2',
    read: {
      lede: 'A tag is a movable label. A digest is the actual thing.',
      body: [
        'An image is a JSON config plus an ordered list of filesystem layers. The digest is a hash of that manifest, so it identifies exact bytes. A tag like `v2.14.1` is a pointer stored in the repository. Anyone with push rights can move it. That is why "we deployed v2.14.1" is a sentence about intent, not evidence.',
        'Layer order matters because the runtime stacks them with an overlay filesystem. Shared base layers are stored once and reused, which is why ten services based on `node:20-alpine` do not consume ten copies of Alpine. When you pull by tag, the registry resolves the tag to a manifest digest and fetches the missing blobs. Record that digest in the change record if you want to argue about what actually ran at 02:14.'
      ],
      objectives: [
        'Resolve a tag to its manifest digest and read the layer stack',
        'Explain why two pulls of the same tag can produce different bytes',
        'Use `docker history` to connect an instruction to a layer'
      ],
      keyIdeas: [
        { title: 'Tags move, digests do not', body: 'Tags are for humans and release trains. Digests are for evidence, rollback, and admission policy.' },
        { title: 'Layers are cached by content', body: 'A changed instruction invalidates that layer and every layer after it. Shared base layers stay shared.' }
      ],
      artifact: {
        title: 'Image identity record for a release ticket',
        language: 'bash',
        code: `docker pull nginx:1.27
docker images --digests nginx
docker inspect --format '{{index .RepoDigests 0}}' nginx:1.27
docker history --no-trunc nginx:1.27 | head -n 6
docker inspect --format '{{.Size}} {{.Created}}' nginx:1.27
docker inspect --format '{{.Config.Image}}' nginx:1.27`,
        caption: 'Paste this into a release ticket instead of a tag. Future-you will need the digest when the tag has moved and the incident channel wants proof.'
      }
    },
    lab: {
      brief: 'Pull a known image, extract its digest, and inspect the layer history. Then explain why the tag alone would not settle a "what is running?" argument.',
      context: null,
      steps: [
        { text: 'Pull a pinned nginx tag and list images with digests.', command: 'docker pull nginx:1.27' },
        { text: 'Read the repository digest from the image metadata.', command: `docker inspect --format '{{index .RepoDigests 0}}' nginx:1.27` },
        { text: 'Walk the layer history and note which instruction created the biggest layer.', command: 'docker history --no-trunc nginx:1.27 | head -n 8' }
      ],
      checks: [
        { id: 'm1-l2-c1', label: 'Pull the pinned nginx image', type: 'command', pattern: 'docker pull nginx:1.27' },
        { id: 'm1-l2-c2', label: 'Inspect the image layer history', type: 'command', pattern: 'docker history.*nginx' }
      ],
      hints: [
        'Use the tag, not the digest, for the pull. The digest is what you are trying to discover.',
        '`docker images --digests` shows a short digest. `docker inspect` gives the full repo digest.',
        'The history output includes the instruction that produced each layer. Look for the base image and the package install.'
      ],
      solution: [
        'docker pull nginx:1.27',
        `docker inspect --format '{{index .RepoDigests 0}}' nginx:1.27`,
        'docker history --no-trunc nginx:1.27 | head -n 8',
        'docker images --digests nginx'
      ],
      debrief: 'You now have two identifiers for one image: a human tag and a content digest. In a rollback or a supply-chain review, the digest is the one that survives an argument. Keep the tag for the deploy command; keep the digest for the ticket.'
    },
    quiz: {
      question: 'A registry tag `vela/checkout-api:v2.14.1` is overwritten by a rebuild. What happens to pods already running that image?',
      options: [
        'The image is deleted from the node and the pods crash',
        'The tag change fails because images are immutable',
        'They keep the old image until they are recreated or restarted',
        'They immediately pull the new manifest and hot-reload'
      ],
      answer: 2,
      explanation: 'Running containers use the local image they started with. The tag move affects the next pull or pod creation, which is exactly why a rollout can ship something different from what the tag meant yesterday.'
    }
  },
  'm1-l3': {
    id: 'm1-l3',
    read: {
      lede: 'A Dockerfile is a build recipe with a cache and a grudge.',
      body: [
        'Each instruction becomes a layer or a metadata change. `FROM` chooses the base, `WORKDIR` sets the cwd, `COPY` brings files in, `RUN` executes at build time, and `CMD` is the default process at runtime. The build context is everything under the directory you pass to `docker build`, minus `.dockerignore`, so building from `/` is how you ship your entire home directory to a daemon.',
        'The runtime image should contain what the process needs, not what the build needed. That distinction drives multi-stage builds later. For now, keep the first Dockerfile boring: pin the base, copy dependency manifests before source so caching works, run as a non-root user, and make `CMD` exec-form so signals reach the process. A Dockerfile that works is not the same as a Dockerfile you can operate.'
      ],
      objectives: [
        'Build a tagged image from a small Dockerfile and run it',
        'Read image layers to see which instruction produced which layer',
        'Explain the difference between build-time `RUN` and runtime `CMD`'
      ],
      keyIdeas: [
        { title: 'Build context is an input', body: 'More context means slower builds and a larger attack surface. Use `.dockerignore` before the first build, not after.' },
        { title: 'CMD is the process contract', body: 'Exec-form CMD gives PID 1 the app process, so SIGTERM can shut it down cleanly. Shell-form wraps it in `/bin/sh -c` and hides signals.' }
      ],
      artifact: {
        title: 'First service Dockerfile',
        language: 'dockerfile',
        code: `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 8080
CMD ["node", "server.js"]`,
        caption: 'Eight lines, two cache boundaries, one non-root user. The dependency install is separated from the source copy so a code change does not reinstall node_modules.'
      }
    },
    lab: {
      brief: 'A sample app lives under `/home/sre/labs/api`. Build it as `demo:1.0`, run it, and confirm the container is serving. The image is the deliverable; the container is just the test.',
      context: null,
      steps: [
        { text: 'Move into the app directory and build a tagged image.', command: 'cd /home/sre/labs/api && docker build -t demo:1.0 .' },
        { text: 'Run the image in the background with a published port.', command: 'docker run -d --name demo -p 8080:8080 demo:1.0' },
        { text: 'Confirm the process is running and the port is mapped.', command: 'docker ps --filter name=demo' }
      ],
      checks: [
        { id: 'm1-l3-c1', label: 'Build the demo image from the lab Dockerfile', type: 'command', pattern: 'docker build.*demo:1.0' },
        { id: 'm1-l3-c2', label: 'Run the built image as a container', type: 'command', pattern: 'docker run.*demo:1.0' }
      ],
      hints: [
        'The build context is the dot at the end of the command. Run it from the directory with the Dockerfile.',
        'If the build fails on `npm ci`, check whether `package-lock.json` exists in the context.',
        'Use `-d` so the container does not hold your terminal, and publish the same port the app listens on.'
      ],
      solution: [
        'cd /home/sre/labs/api',
        'docker build -t demo:1.0 .',
        'docker run -d --name demo -p 8080:8080 demo:1.0',
        'docker ps --filter name=demo'
      ],
      debrief: 'You turned a directory into an image and an image into a process. The order matters: a build failure is a recipe problem, a run failure is a process or config problem. Most beginners debug the wrong one. Next we add the three flags that make a container useful.'
    },
    quiz: {
      question: 'The container exits immediately when run, but `docker build` succeeded. Where do you look first?',
      options: [
        'The runtime command and its logs, because build success says nothing about the process',
        'The Dockerfile FROM line, because the base image is probably wrong',
        'The registry, because the image was not pushed',
        'The host kernel version, because containers need a matching kernel'
      ],
      answer: 0,
      explanation: 'A build proves the filesystem assembled. It does not prove the entrypoint can run or that config exists at runtime. `docker logs` and `docker inspect` are the next evidence, not a rebuild.'
    }
  },
  'm1-l4': {
    id: 'm1-l4',
    read: {
      lede: 'Configuration belongs outside the image, or you will rebuild to change a log level.',
      body: [
        'Three runtime knobs cover most of what makes a container useful. Ports publish a container port on the host; `EXPOSE` is documentation, while `-p 8080:8080` is the actual NAT rule. Environment variables inject config at start, which keeps one image reusable across staging and production. Mounts put data somewhere that survives the container, either a named volume managed by Docker or a bind mount to a host path.',
        'The trap is treating any of these as magic. A published port can conflict with another process. An env var set in the Dockerfile is baked into the image and leaks into every environment. A bind mount inherits host permissions, so a container running as a non-root user can suddenly fail to write. Wire the flags deliberately, then inspect what the runtime actually did.'
      ],
      objectives: [
        'Publish a container port and verify the mapping with inspect',
        'Inject runtime configuration without editing the Dockerfile',
        'Mount host data into a container and confirm the mount source'
      ],
      keyIdeas: [
        { title: 'EXPOSE is not publish', body: 'EXPOSE is metadata for tooling and docs. Traffic arrives only when a publish rule maps a host port to the container port.' },
        { title: 'Mounts outlive containers', body: 'Named volumes and bind mounts survive `docker rm`. The writable layer does not. Choose which one holds state.' }
      ],
      artifact: {
        title: 'Local run configuration for a service',
        language: 'yaml',
        code: `services:
  api:
    image: vela/demo-api:1.0
    ports:
      - "8080:8080"
    environment:
      LOG_LEVEL: debug
      SERVICE_NAME: demo-api
    volumes:
      - ./data:/data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8080/healthz"]
      interval: 10s`,
        caption: 'Compose is just a file full of the same `docker run` flags. Keeping it next to the repo makes local config reviewable instead of folklore.'
      }
    },
    lab: {
      brief: 'Run `vela/demo-api:1.0` with a published port, a runtime log level, and a host data directory. Then prove all three are real with inspect and exec.',
      context: null,
      steps: [
        { text: 'Run the image with a port, an env var, and a bind mount.', command: 'docker run -d --name demo-cfg -p 8080:8080 -e LOG_LEVEL=debug -v /home/sre/labs/data:/data vela/demo-api:1.0' },
        { text: 'Confirm the process sees the env var.', command: 'docker exec demo-cfg env | grep LOG_LEVEL' },
        { text: 'Inspect the mount and port mapping the runtime actually applied.', command: `docker inspect --format '{{json .Mounts}}' demo-cfg` }
      ],
      checks: [
        { id: 'm1-l4-c1', label: 'Run the container with a runtime env var and port', type: 'command', pattern: 'docker run.*-e LOG_LEVEL=debug' },
        { id: 'm1-l4-c2', label: 'Inspect the container mounts', type: 'command', pattern: 'docker inspect.*Mounts' }
      ],
      hints: [
        'Flag order does not matter to Docker, but the image name must come last.',
        '`docker inspect` with `--format` is the shortest path to a specific field. The braces are Go templates, not shell.',
        'If the bind mount source does not exist, Docker may create a directory. Check the source path first.'
      ],
      solution: [
        'docker run -d --name demo-cfg -p 8080:8080 -e LOG_LEVEL=debug -v /home/sre/labs/data:/data vela/demo-api:1.0',
        'docker exec demo-cfg env | grep LOG_LEVEL',
        `docker inspect --format '{{json .Mounts}}' demo-cfg`
      ],
      debrief: 'You separated image from config and data. That separation is what lets the same digest run in staging and production with different behavior. It also means most "it works in staging" bugs are a missing env var or a mount that points somewhere else, not a broken image.'
    },
    quiz: {
      question: 'A container listens on 8080 and you run it with `-p 9090:8080`. Where do you connect from the host?',
      options: [
        'localhost:8080, because the container port is exposed',
        'Either port, because Docker publishes both',
        'The container IP on port 9090 only',
        'localhost:9090, because the host port is first'
      ],
      answer: 3,
      explanation: 'The mapping is host:container. `9090:8080` means host 9090 forwards to container 8080. People reverse it under pressure and then debug the app.'
    }
  },
  'm1-l5': {
    id: 'm1-l5',
    read: {
      lede: 'Exit codes are the shortest incident report you will ever get.',
      body: [
        'A process exits with a number. Zero means it chose to stop successfully. One usually means an application error. 137 means it was killed with SIGKILL, which on a container platform often means the OOM killer or a forced stop. 143 means SIGTERM, a polite shutdown that the app acknowledged. Those four cover most of what you will see in a restart loop.',
        'Restart policy decides what the runtime does next. `no` leaves the container dead. `on-failure` retries a non-zero exit, with an optional cap. `always` restarts regardless, including after a clean exit, which is usually wrong for a batch job. `unless-stopped` is `always` with a manual off switch. Docker backs off between attempts, so a container in a restart loop is not actually running most of the time; it is waiting to fail again.'
      ],
      objectives: [
        'Read the last exit code and restart count from container state',
        'Choose a restart policy that matches the workload type',
        'Distinguish an app error from an OOM kill or a forced stop'
      ],
      keyIdeas: [
        { title: '137 is not a code you wrote', body: '128 plus signal 9 means the process was killed. Look for memory limits, node pressure, or a manual stop.' },
        { title: 'Restart policy is not a health check', body: 'It controls whether the runtime retries. It does not make a broken app healthy or add readiness gating.' }
      ],
      artifact: {
        title: 'Exit-code triage card',
        language: 'text',
        code: `0    clean exit; if unexpected, the entrypoint finished
1    application error; read the logs before the last line
126  command found but not executable (permissions)
127  command not found (bad entrypoint or PATH)
137  SIGKILL; suspect OOM or forced stop
143  SIGTERM; graceful shutdown or timeout
OOMKilled  check memory limit and actual RSS`,
        caption: 'Tape this to the incident channel. It turns "the container keeps dying" into a specific next command.'
      }
    },
    lab: {
      brief: 'Deliberately exit with code 7, read the runtime state, then run a container with a bounded restart policy and watch it give up. No Kubernetes yet; this is the runtime telling you the truth.',
      context: null,
      steps: [
        { text: 'Run a container whose only job is to fail with a known code.', command: `docker run --name exit-demo alpine:3.20 sh -c 'exit 7'` },
        { text: 'Read the exit code from the stopped container.', command: `docker inspect --format '{{.State.ExitCode}}' exit-demo` },
        { text: 'Start a failing container with a retry cap and inspect the restart count.', command: `docker run -d --name retry-demo --restart on-failure:3 alpine:3.20 sh -c 'echo boom; exit 1'` }
      ],
      checks: [
        { id: 'm1-l5-c1', label: 'Inspect the recorded exit code', type: 'command', pattern: 'docker inspect.*ExitCode' },
        { id: 'm1-l5-c2', label: 'Run a container with a bounded restart policy', type: 'command', pattern: 'docker run.*--restart on-failure:3' }
      ],
      hints: [
        'A container that exits is still listed under `docker ps -a`; that is where the state lives.',
        'Use `--format` with `.State.ExitCode`. The braces are part of the Go template.',
        'Give the retry demo a command that fails immediately, otherwise it will just sleep and teach you nothing.'
      ],
      solution: [
        `docker run --name exit-demo alpine:3.20 sh -c 'exit 7'`,
        `docker inspect --format '{{.State.ExitCode}}' exit-demo`,
        `docker run -d --name retry-demo --restart on-failure:3 alpine:3.20 sh -c 'echo boom; exit 1'`,
        'docker inspect --format \'{{.RestartCount}}\' retry-demo'
      ],
      debrief: 'You now have a habit: read the exit code before you read the stack trace. Exit 7 told you the app chose to fail; a 137 would have sent you to memory limits instead. The restart policy then decides whether the failure becomes a loop or a stopped container. Kubernetes adds probes and backoff, but the underlying question is identical.'
    },
    quiz: {
      question: 'A container exits repeatedly with code 137. Which hypothesis should you test first?',
      options: [
        'The application returned a validation error',
        'The container cannot resolve DNS',
        'The process was killed for exceeding memory or by a forced stop',
        'The entrypoint binary is missing from the image'
      ],
      answer: 2,
      explanation: '137 is 128 + SIGKILL. On a container platform the usual causes are an OOM kill or a forced termination, so check the memory limit, actual usage, and recent stop events before touching the app code.'
    }
  },
  'm1-l6': {
    id: 'm1-l6',
    read: {
      lede: 'A container that dies in two seconds has already told you why. Read the last two seconds.',
      body: [
        'The first five things to check, in order: the logs from the failed run, the exit code, the effective command and entrypoint, the env and mounted config it actually received, and whether the process can even start with an interactive shell. That order moves from cheapest evidence to most expensive. Rebuilding the image before reading logs is how a five-minute problem becomes an afternoon.',
        'If the image has no shell, you cannot exec into the dead container, but you can run a copy with the entrypoint overridden. `docker run --rm -it --entrypoint sh image` tells you whether the filesystem and tooling are intact. If the app fails only when it reads config, the bug is in the config contract, not the binary. The deliverable in this lesson is not a fixed container; it is a short evidence chain someone else could follow.'
      ],
      objectives: [
        'Collect logs, exit code, and effective config from a dead container',
        'Override the entrypoint to get a shell without rebuilding',
        'Write a three-line evidence chain that names the failing input'
      ],
      keyIdeas: [
        { title: 'Dead containers keep evidence', body: '`docker logs` and `docker inspect` still work after exit. Deleting the container deletes the easiest copy of the evidence.' },
        { title: 'Reproduce with the same inputs', body: 'A copy with the same env and mount will fail the same way, which lets you test a fix without touching the original.' }
      ],
      artifact: {
        title: 'Crash triage note from the on-call channel',
        language: 'text',
        code: `service: demo-api
symptom: exits ~1s after start, restart loop
exit_code: 1
last_log: "invalid DEMO_MODE: expected strict|lenient, got typo"
effective_cmd: node server.js
env: DEMO_MODE=typo, LOG_LEVEL=debug
hypothesis: bad runtime config, not a bad build
next: rerun with DEMO_MODE=strict; verify /healthz`,
        caption: 'This note is the actual deliverable. Anyone can rerun the container; not everyone can explain which input was wrong.'
      }
    },
    lab: {
      brief: 'A demo container exits because of a bad runtime value. Prove it with logs and inspect, then get a shell in a copy without rebuilding the image.',
      context: null,
      steps: [
        { text: 'Run the image with an invalid config value and let it die.', command: 'docker run -d --name broken -e DEMO_MODE=typo vela/demo-api:1.0' },
        { text: 'Read the last lines and the exit code.', command: 'docker logs --tail 20 broken' },
        { text: 'Open a shell in a fresh copy to inspect the filesystem.', command: 'docker run --rm -it --entrypoint sh vela/demo-api:1.0' }
      ],
      checks: [
        { id: 'm1-l6-c1', label: 'Read logs from the failed container', type: 'command', pattern: 'docker logs.*broken' },
        { id: 'm1-l6-c2', label: 'Inspect the failed container state', type: 'command', pattern: 'docker inspect.*broken' }
      ],
      hints: [
        'The container is stopped, not gone. `docker ps -a` still lists it.',
        'The failing value is in the environment, so `docker inspect` is as important as the logs.',
        'If `node server.js` only fails at config validation, a shell will start fine. That is a useful negative result.'
      ],
      solution: [
        'docker run -d --name broken -e DEMO_MODE=typo vela/demo-api:1.0',
        'docker logs --tail 20 broken',
        `docker inspect --format '{{.State.ExitCode}}' broken`,
        'docker run --rm -it --entrypoint sh vela/demo-api:1.0'
      ],
      debrief: 'The image was fine. The runtime input was not. That distinction is the whole lesson: most immediate container deaths are entrypoint or config problems, not build problems. Keep the container around until you have the evidence, then fix the input and rerun. In Module 7 we do the same investigation with probes and restart counts.'
    },
    quiz: {
      question: 'A container exits immediately and the image has no shell. What is the most useful next move?',
      options: [
        'Increase the memory limit and rerun',
        'Run a copy with `--entrypoint sh` to inspect the filesystem and config',
        'Rebuild the image with a shell and redeploy',
        'Delete the container and pull the image again'
      ],
      answer: 1,
      explanation: 'Overriding the entrypoint gives you a shell in the same filesystem without changing the artifact. If the shell starts, the image is intact and the failure is in the command or config.'
    }
  },
  'm2-l1': {
    id: 'm2-l1',
    read: {
      lede: 'Your build tools do not need to ship to production.',
      body: [
        'A multi-stage build uses more than one `FROM`. The first stage has compilers, package managers, and source. The final stage starts from a small runtime base and copies only the built artifact. The intermediate stages are discarded, so the compiler, the source tree, and the test dependencies never reach the registry. The result is smaller, faster to pull, and harder to exploit.',
        'Smaller is not automatically better. A distroless image has no shell, which is excellent for attack surface and inconvenient at 02:00 when you want to exec in. A slim Alpine image changes the libc and can break native modules. The judgment call is choosing the smallest image that still lets you operate it. Measure before and after; "it feels smaller" is not a size report.'
      ],
      objectives: [
        'Split a build into a builder stage and a minimal runtime stage',
        'Measure image size before and after the split',
        'Decide when a shell-less runtime image is worth the operational cost'
      ],
      keyIdeas: [
        { title: 'Only the final stage ships', body: 'Everything in the builder is thrown away unless you explicitly copy it. That is the whole security and size argument.' },
        { title: 'Runtime debugging has a price', body: 'Distroless images are smaller and safer, but you need another way in. Choose deliberately, not by fashion.' }
      ],
      artifact: {
        title: 'Multi-stage Dockerfile for the demo API',
        language: 'dockerfile',
        code: `FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY package*.json ./
RUN npm ci --omit=dev
USER node
CMD ["node", "dist/server.js"]`,
        caption: 'The build stage keeps the compiler and dev dependencies. The runtime stage copies only the compiled output and production modules.'
      }
    },
    lab: {
      brief: 'Build the sample app with a single-stage Dockerfile, then with the multi-stage version. Compare the resulting image sizes and layer counts.',
      context: null,
      steps: [
        { text: 'Build the heavyweight image from the single-stage file.', command: 'cd /home/sre/labs/api && docker build -f Dockerfile.single -t demo-api:fat .' },
        { text: 'Build the multi-stage image from the optimized file.', command: 'docker build -f Dockerfile.multi -t demo-api:slim .' },
        { text: 'Compare sizes and layers side by side.', command: 'docker images demo-api' }
      ],
      checks: [
        { id: 'm2-l1-c1', label: 'Build the multi-stage image', type: 'command', pattern: 'docker build.*demo-api:slim' },
        { id: 'm2-l1-c2', label: 'List both demo-api image variants', type: 'command', pattern: 'docker images.*demo-api' }
      ],
      hints: [
        'The `-f` flag selects the Dockerfile; the final dot is still the build context.',
        'If both images look the same size, check whether the runtime stage is copying the whole build directory.',
        'Look at the layer count too. A smaller final layer does not help if you copied a 400 MB node_modules tree.'
      ],
      solution: [
        'cd /home/sre/labs/api',
        'docker build -f Dockerfile.single -t demo-api:fat .',
        'docker build -f Dockerfile.multi -t demo-api:slim .',
        'docker images demo-api'
      ],
      debrief: 'You cut the build tooling out of the artifact. The runtime image is now a smaller thing to pull, scan, and reason about. The tradeoff is that a distroless or slim image may not have the tools you want during an incident, so keep a debug path that does not require rebuilding.'
    },
    quiz: {
      question: 'Your multi-stage image is still 900 MB. What is the most likely cause?',
      options: [
        'Multi-stage builds always keep the builder layer',
        'Alpine base images are larger than Ubuntu images',
        'Docker caches all stages in the final manifest',
        'The final stage copied the whole build directory or installed dev dependencies'
      ],
      answer: 3,
      explanation: 'Discarded stages do not ship. A large final image usually means a broad `COPY --from=build /app /app` or a production install that still includes dev packages.'
    }
  },
  'm2-l2': {
    id: 'm2-l2',
    read: {
      lede: 'If the same commit gives you two digests, your build is not reproducible.',
      body: [
        'Docker caches a layer when the instruction and its inputs are unchanged. That is why `COPY package*.json` before `COPY . .` is a performance decision: a source change does not invalidate the dependency install. It is also why `COPY . .` early makes every build slow. The cache is local, not part of the image, so two machines can produce different results from the same Dockerfile.',
        'Reproducibility is a separate property. Floating base tags, unpinned package ranges, build timestamps, and network fetches all make the output drift. Pin the base by digest, commit the lockfile, use `npm ci` instead of `npm install`, and avoid `latest` in `apt-get`. If you need bit-for-bit builds, record the base digest and build arguments in the release metadata. Most teams settle for "same inputs, same behavior," which is weaker but still worth writing down.'
      ],
      objectives: [
        'Explain which Dockerfile changes invalidate which cache layers',
        'Use `.dockerignore` and ordered COPY instructions to control the context',
        'Identify the common sources of non-reproducible image builds'
      ],
      keyIdeas: [
        { title: 'Cache is a build-time optimization', body: 'A cache hit does not guarantee the same bytes as someone else. It only means this builder reused a layer.' },
        { title: 'Pin the inputs you can', body: 'Base digest, lockfile, and exact package versions remove most drift. Build timestamps and remote scripts are harder.' }
      ],
      artifact: {
        title: 'Build context hygiene file',
        language: 'text',
        code: `node_modules
.git
.env
*.log
coverage
dist
tmp
.DS_Store
Dockerfile*
docker-compose*.yml`,
        caption: 'A `.dockerignore` is not cosmetic. It keeps secrets, git history, and local build output out of the context and out of the image.'
      }
    },
    lab: {
      brief: 'Build the same image twice, capture the image ID each time, then touch a source file and observe which cache layers are reused. The point is to predict the cache before you run the command.',
      context: null,
      steps: [
        { text: 'Build once and record the image ID.', command: 'cd /home/sre/labs/api && docker build -t demo-api:cache .' },
        { text: 'Inspect the image ID and creation time.', command: `docker inspect --format '{{.Id}} {{.Created}}' demo-api:cache` },
        { text: 'Rebuild after touching a source file and compare.', command: 'touch server.js && docker build -t demo-api:cache .' }
      ],
      checks: [
        { id: 'm2-l2-c1', label: 'Build the image with the lab Dockerfile', type: 'command', pattern: 'docker build.*demo-api:cache' },
        { id: 'm2-l2-c2', label: 'Inspect the image ID and creation time', type: 'command', pattern: 'docker inspect.*demo-api:cache' }
      ],
      hints: [
        'The second build will reuse the dependency layer if package files did not change.',
        'Image IDs are content hashes; creation time is metadata. Compare both.',
        'Touch a source file, not `package.json`, or you will invalidate the expensive layer and learn the wrong lesson.'
      ],
      solution: [
        'cd /home/sre/labs/api',
        'docker build -t demo-api:cache .',
        `docker inspect --format '{{.Id}} {{.Created}}' demo-api:cache`,
        'touch server.js',
        'docker build -t demo-api:cache .'
      ],
      debrief: 'The cache is predictable once you know what each instruction consumes. Put the slow, rarely changing steps first and the fast, frequently changing steps last. Reproducibility is the harder half: the same cache behavior on your laptop says nothing about the CI builder unless the inputs are pinned.'
    },
    quiz: {
      question: 'Which change is most likely to invalidate the `npm ci` layer?',
      options: [
        'Editing `package-lock.json`',
        'Editing `server.js`',
        'Adding a line to `.dockerignore`',
        'Changing the image tag in the deploy manifest'
      ],
      answer: 0,
      explanation: 'The dependency layer is keyed on the copied package manifests. A source edit should only invalidate layers after `COPY . .` if the Dockerfile is ordered correctly.'
    }
  },
  'm2-l3': {
    id: 'm2-l3',
    read: {
      lede: 'A registry is a blob store with opinions about names.',
      body: [
        'A repository holds manifests; a tag points at a manifest; a manifest points at a config and a set of layer blobs. When you push, the client uploads any blobs the registry does not already have, then writes the manifest. When you pull, the registry resolves the tag to a manifest digest and returns the missing blobs. The digest is the identity; the tag is the convenience.',
        'Retention is where registries become operational. If you keep every tag forever, storage grows and the scan queue grows with it. If you delete aggressively, you break rollbacks to old revisions. The usual compromise is keep release tags for the support window, keep digests referenced by running deployments, and garbage-collect unreferenced blobs. Do not confuse deleting a tag with deleting the underlying image; the manifest and blobs can survive until a garbage collection runs.'
      ],
      objectives: [
        'Trace the pull, tag, and push sequence for a repository',
        'Distinguish a deleted tag from a deleted manifest or blob',
        'Explain how retention policy affects rollback and audit'
      ],
      keyIdeas: [
        { title: 'Push only moves missing blobs', body: 'The second push of a similar image is fast because most layers already exist. That is also why registry storage is not the sum of image sizes.' },
        { title: 'Deleting a tag is not deleting an image', body: 'The manifest can still be addressable by digest. Garbage collection is a separate, dangerous step.' }
      ],
      artifact: {
        title: 'Release push transcript',
        language: 'bash',
        code: `docker pull vela/demo-api:1.0
docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:1.0
docker push registry.vela.internal/checkout/demo-api:1.0
docker pull registry.vela.internal/checkout/demo-api:1.0
docker inspect --format '{{index .RepoDigests 0}}' registry.vela.internal/checkout/demo-api:1.0
docker images --digests registry.vela.internal/checkout/demo-api`,
        caption: 'Note the digest after the push. That is the value the deployment should record, not the tag you typed.'
      }
    },
    lab: {
      brief: 'Move an image from the public name to the internal registry path, push it, and capture the digest. This is the mechanical part of a release that everyone thinks is trivial until a tag resolves to the wrong bytes.',
      context: null,
      steps: [
        { text: 'Pull the known-good demo image.', command: 'docker pull vela/demo-api:1.0' },
        { text: 'Tag it for the internal registry path.', command: 'docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:1.0' },
        { text: 'Push the tagged image and read the resulting digest.', command: 'docker push registry.vela.internal/checkout/demo-api:1.0' }
      ],
      checks: [
        { id: 'm2-l3-c1', label: 'Tag the image for the internal registry', type: 'command', pattern: 'docker tag vela/demo-api:1.0.*demo-api:1.0' },
        { id: 'm2-l3-c2', label: 'Push the image to the registry', type: 'command', pattern: 'docker push.*demo-api:1.0' }
      ],
      hints: [
        'A tag command takes source then destination. The destination includes the registry host.',
        'If the push is rejected, check that the repository path exists and you are authenticated.',
        'After the push, inspect the repo digest. That is the immutable identifier for the release ticket.'
      ],
      solution: [
        'docker pull vela/demo-api:1.0',
        'docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:1.0',
        'docker push registry.vela.internal/checkout/demo-api:1.0',
        `docker inspect --format '{{index .RepoDigests 0}}' registry.vela.internal/checkout/demo-api:1.0`
      ],
      debrief: 'The push succeeded, but the useful output is the digest. Tags are how humans request an image; digests are how the platform proves which one ran. Next time a deploy "used the right tag" and behavior changed, you will know which question to ask.'
    },
    quiz: {
      question: 'A tag is deleted from the registry, but a pod is still running that image. What is true?',
      options: [
        'The deployment rolls back automatically to the previous tag',
        'The pod keeps running; the image may still exist by digest until garbage collection',
        'The pod is evicted immediately because the tag is gone',
        'The image is removed from every node on the next kubelet sync'
      ],
      answer: 1,
      explanation: 'Running containers use local image content. Deleting a tag does not reach into nodes or running pods, and the manifest can remain addressable by digest until a separate garbage collection removes it.'
    }
  },
  'm2-l4': {
    id: 'm2-l4',
    read: {
      lede: 'A scanner is a smoke alarm, not a fire department.',
      body: [
        'A vulnerability finding has four parts that matter: the CVE, the affected package and installed version, the fixed version, and whether the vulnerable code is reachable in your runtime. Severity alone is not a decision. A critical CVE in a compiler that never ships is noise. A medium in a TLS library that terminates every connection is not. The scan is evidence; the judgment is yours.',
        'SBOM and provenance answer different questions. The SBOM says what is inside the image. Provenance says how and where it was built. Neither replaces a scan, and none of them replace a patch cadence. The operational loop is: read the finding, identify the base image or direct dependency that owns it, find the fixed version, rebuild, rescan, and roll out. If the fixed version does not exist, you need a compensating control, not a sternly worded ticket.'
      ],
      objectives: [
        'Read a finding down to the owning package and fixed version',
        'Separate reachable risk from scanner severity',
        'Use image history and labels to find the base image that needs patching'
      ],
      keyIdeas: [
        { title: 'Find the owner', body: 'Most findings come from the base image or a transitive dependency. Patching the app code will not fix a libssl finding.' },
        { title: 'Rescan after the rebuild', body: 'A new base tag can introduce new findings. The only trustworthy post-patch state is a fresh scan of the new digest.' }
      ],
      artifact: {
        title: 'Finding triage record',
        language: 'text',
        code: `image: vela/identity-api:v2.21.0
finding: CVE-2026-3181
severity: Critical
package: libssl3 3.1.4-r0
fixed_in: 3.1.5-r0
reachable: TLS termination on every inbound request
owner: base image alpine:3.19
action: bump base to alpine:3.20, rebuild, rescan
rollback: previous digest retained for 30 days`,
        caption: 'The "owner" and "reachable" lines are what turn a scanner tab into a decision. Without them, severity is just a color.'
      }
    },
    lab: {
      brief: 'Inspect the identity API image for its base layers and labels, then cross-check the registry finding for that tag. You are building the evidence packet a security reviewer will ask for.',
      context: null,
      steps: [
        { text: 'Pull the image under review.', command: 'docker pull vela/identity-api:v2.21.0' },
        { text: 'Read the build labels that identify base image and source.', command: `docker inspect --format '{{json .Config.Labels}}' vela/identity-api:v2.21.0` },
        { text: 'Find the layer that installed the affected package.', command: 'docker history --no-trunc vela/identity-api:v2.21.0 | head -n 10' }
      ],
      checks: [
        { id: 'm2-l4-c1', label: 'Pull the image under review', type: 'command', pattern: 'docker pull vela/identity-api:v2.21.0' },
        { id: 'm2-l4-c2', label: 'Inspect the image layer history', type: 'command', pattern: 'docker history.*identity-api' }
      ],
      hints: [
        'Labels are sparse in many images. If there is no base label, the history still shows the base layers.',
        'The package install usually appears as a `RUN apk add` or `RUN apt-get install` layer.',
        'Check the registry findings view for the CVE detail; the terminal gives you the provenance.'
      ],
      solution: [
        'docker pull vela/identity-api:v2.21.0',
        `docker inspect --format '{{json .Config.Labels}}' vela/identity-api:v2.21.0`,
        'docker history --no-trunc vela/identity-api:v2.21.0 | head -n 10'
      ],
      debrief: 'You connected a CVE to a package, a package to a layer, and a layer to a base image. That chain is the patch plan. The common trap is treating the scan as a blocker to argue with instead of a map to the owning layer.'
    },
    quiz: {
      question: 'A critical CVE is reported in a package that exists only in the discarded builder stage. What is the right action?',
      options: [
        'Delete the scanner finding because build stages do not matter',
        'Rebuild the runtime on a different libc immediately',
        'Confirm it is absent from the final image, document that, and prioritize accordingly',
        'Block the release until the builder package is patched anyway'
      ],
      answer: 2,
      explanation: 'The final image is the shipped artifact. Verify the package is absent from it, record the reasoning, and spend the urgency on findings that are actually present and reachable.'
    }
  },
  'm2-l5': {
    id: 'm2-l5',
    read: {
      lede: '`latest` is not a version. It is a promise someone else can break.',
      body: [
        'An immutable tag is a convention backed by process: `v2.14.1` is built once, pushed once, and never moved. A promotion pipeline moves the digest, not the tag. Staging runs digest A, the canary runs digest A, production runs digest A. If someone rebuilds and re-pushes `v2.14.1`, the pipeline has failed even if the code is identical, because the artifact identity changed.',
        'Promotion by digest also gives you a clean rollback story. The previous production digest is a value you can store and redeploy. A tag like `prod` or `stable` hides which build is live; a digest does not. Some teams keep a human tag for the release train and a digest for the deployment record. That is fine. The rule is that the deploy step resolves to a digest and records it.'
      ],
      objectives: [
        'Promote one digest through staging and production',
        'Explain why re-pushing a version tag breaks auditability',
        'Record the deployed digest in the release artifact'
      ],
      keyIdeas: [
        { title: 'Promote artifacts, not builds', body: 'Building again per environment reintroduces drift. The same digest should move forward.' },
        { title: 'Tags are aliases', body: 'A release tag is useful for humans. The deployment record needs the digest so the alias cannot lie later.' }
      ],
      artifact: {
        title: 'Promotion record for a release',
        language: 'text',
        code: `service: checkout-api
version: v2.14.1
digest: sha256:6f1c...a91d
build: 2026-12-01T22:40Z / ci-8841
staging: deployed 2026-12-02T01:10Z, smoke passed
canary: 25% prod-use1, error rate 0.4%
prod: approved by @checkout-oncall
rollback: sha256:0b7e...31c2 (v2.14.0)`,
        caption: 'The version is for the changelog. The digest is for the deploy, the rollback, and the argument about what actually ran.'
      }
    },
    lab: {
      brief: 'Tag one image as a release candidate, push it, and capture the digest. Then re-tag the same image for production and prove the digest did not change. That is promotion.',
      context: null,
      steps: [
        { text: 'Pull the known-good demo image and tag it as a release candidate.', command: 'docker pull vela/demo-api:1.0' },
        { text: 'Tag the candidate for the production repository path.', command: 'docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:prod-2026-12-02' },
        { text: 'Push and compare the digest with the source image.', command: `docker inspect --format '{{index .RepoDigests 0}}' registry.vela.internal/checkout/demo-api:prod-2026-12-02` }
      ],
      checks: [
        { id: 'm2-l5-c1', label: 'Create the production promotion tag', type: 'command', pattern: 'docker tag.*prod-2026-12-02' },
        { id: 'm2-l5-c2', label: 'Read the promoted image digest', type: 'command', pattern: 'docker inspect.*prod-2026-12-02' }
      ],
      hints: [
        'A tag is just a pointer; the image content does not change when you add a new one.',
        'Inspect the new tag and the original. The repo digest should match the same manifest.',
        'If the digest differs, you tagged a different image, not the candidate you think.'
      ],
      solution: [
        'docker pull vela/demo-api:1.0',
        'docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:prod-2026-12-02',
        'docker push registry.vela.internal/checkout/demo-api:prod-2026-12-02',
        `docker inspect --format '{{index .RepoDigests 0}}' registry.vela.internal/checkout/demo-api:prod-2026-12-02`
      ],
      debrief: 'Promotion is a copy of a pointer, not a rebuild. The digest stayed the same because the bytes stayed the same. When someone asks whether production is running what staging tested, the digest is the only answer that does not depend on trust.'
    },
    quiz: {
      question: 'Why is deploying `registry/app:prod` riskier than deploying the digest it currently points to?',
      options: [
        'The tag can be moved, so the deploy may resolve to different bytes later',
        'Digests are faster to pull than tags',
        'Tags are not supported by Kubernetes',
        'The digest changes every time the pod restarts'
      ],
      answer: 0,
      explanation: 'Tags are mutable aliases. A digest is content-addressed, so recording and deploying it makes the artifact identity stable across retries and rollbacks.'
    }
  },
  'm2-l6': {
    id: 'm2-l6',
    read: {
      lede: 'The bad image is never the only artifact. The trail is the lesson.',
      body: [
        'A bad release rarely arrives alone. There is a typo tag, a cache hit that hid a missing file, a rebuilt tag that no longer matches staging, or a base image change that landed between scan and push. The registry is where those stories become evidence: manifest history, push timestamps, digests, and the deploy record that says which digest each environment received.',
        'This lab gives you a failed pull and a working image with a suspicious history. Your job is to reconstruct what happened, then push a corrected tag without pretending the old one never existed. The habit to build is simple: when an image is wrong, identify whether the problem is the reference (tag, path), the artifact (digest, layers), or the runtime (env, command). Those are three different fixes.'
      ],
      objectives: [
        'Diagnose a failed image pull as a reference problem, not a code problem',
        'Trace an image tag through history and digest evidence',
        'Re-push a corrected artifact while preserving the audit trail'
      ],
      keyIdeas: [
        { title: 'Pull failures are reference failures', body: 'A missing tag or wrong repository path fails before the container starts. The image may be perfectly healthy under another name.' },
        { title: 'Do not erase the evidence', body: 'Keep the bad tag or record its digest. The incident review needs the trail more than it needs a tidy registry.' }
      ],
      artifact: {
        title: 'Registry incident timeline',
        language: 'text',
        code: `01:58  CI builds demo-api:1.0-rc2, pushes to vela/demo-api
02:04  deploy references demo-api:1.0-rc2-typo
02:05  kubelet: ImagePullBackOff, manifest unknown
02:07  on-call confirms tag does not exist
02:09  retag rc2 digest as 1.0-rc2-typo? no: fix deploy reference
02:12  rollout restarted with correct tag
02:16  pods ready, image digest recorded in incident`,
        caption: 'The timeline separates the reference bug from the artifact. That distinction is what keeps the next incident from becoming a rebuild.'
      }
    },
    lab: {
      brief: 'A deploy points at `vela/demo-api:1.0-typo`, which does not exist. Prove the pull fails for a reference reason, then inspect the real `1.0` image and push a corrected tag.',
      context: null,
      steps: [
        { text: 'Try the bad pull and read the failure.', command: 'docker pull vela/demo-api:1.0-typo' },
        { text: 'Inspect the known-good image history and digest.', command: 'docker history vela/demo-api:1.0 | head -n 8' },
        { text: 'Retag the good image and push the corrected reference.', command: 'docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:1.0 && docker push registry.vela.internal/checkout/demo-api:1.0' }
      ],
      checks: [
        { id: 'm2-l6-c1', label: 'Attempt the bad image pull', type: 'command', pattern: 'docker pull vela/demo-api:1.0-typo' },
        { id: 'm2-l6-c2', label: 'Inspect the known-good image history', type: 'command', pattern: 'docker history.*demo-api:1.0' }
      ],
      hints: [
        'Read the error text literally. `manifest unknown` means the name, not the image content.',
        'The good image is `vela/demo-api:1.0`; the extra suffix is the entire bug.',
        'Push the corrected tag and record its digest so the deploy can reference immutable evidence.'
      ],
      solution: [
        'docker pull vela/demo-api:1.0-typo',
        'docker pull vela/demo-api:1.0',
        'docker history vela/demo-api:1.0 | head -n 8',
        'docker tag vela/demo-api:1.0 registry.vela.internal/checkout/demo-api:1.0',
        'docker push registry.vela.internal/checkout/demo-api:1.0'
      ],
      debrief: 'The image was fine; the reference was wrong. A pull failure is one of the few incidents where you can rule out the application before writing a single line of code. The audit trail matters too: keep the bad reference in the incident record so the next review can see how it got there.'
    },
    quiz: {
      question: '`ImagePullBackOff` with `manifest unknown` on a tag that worked yesterday. What changed?',
      options: [
        'The node ran out of disk and cannot unpack the image',
        'The application failed its readiness probe',
        'The container exited with code 1',
        'The tag or repository reference no longer resolves; the image bytes may be unrelated'
      ],
      answer: 3,
      explanation: 'The pull fails before any container exists. That points at the reference, registry auth, or repository existence, not at the app or its probes.'
    }
  },
  'm3-l1': {
    id: 'm3-l1',
    read: {
      lede: 'Inside the container, localhost is the container. Outside, it is your laptop.',
      body: [
        'A container gets its own network namespace: its own interfaces, routes, and loopback. Docker creates a veth pair, plugs one end into the container and the other into a bridge on the host. The published port is a NAT rule on the host that forwards traffic to the container IP and port. That is why `localhost:8080` works from your machine and `localhost:8080` inside the container only works if the app itself is listening there.',
        'Two containers on the same user-defined bridge can reach each other by name or IP. A container on the default bridge can reach the host through the gateway, but the host cannot resolve the container by name. Port publishing is not the same as service discovery. When a connection fails, decide first which of the two you are debugging: the path from your machine, or the path between containers.'
      ],
      objectives: [
        'Map a published host port to the container port it forwards to',
        'Read the container network settings and listening sockets',
        'Explain why localhost differs inside and outside a container'
      ],
      keyIdeas: [
        { title: 'Publish is a NAT rule', body: '`-p 8080:80` forwards host 8080 to container 80. The container still listens on 80; nothing changes inside.' },
        { title: 'Bridge is the default path', body: 'A veth pair connects the container namespace to a host bridge. The packet path is real even when the simulator abstracts it.' }
      ],
      artifact: {
        title: 'Port mapping evidence',
        language: 'bash',
        code: `docker run -d --name web -p 8080:80 nginx:1.27
docker inspect --format '{{json .NetworkSettings.Ports}}' web
docker inspect --format '{{.HostConfig.PortBindings}}' web
docker inspect --format '{{.NetworkSettings.IPAddress}}' web
docker exec web ss -lntp
ss -lntp | grep 8080`,
        caption: 'The host sees 8080, the container sees 80, and both are true. Get this straight before debugging a 502.'
      }
    },
    lab: {
      brief: 'Run nginx with a host-to-container port mapping, then collect evidence from both sides of the namespace boundary.',
      context: null,
      steps: [
        { text: 'Start nginx with host port 8080 mapped to container port 80.', command: 'docker run -d --name web -p 8080:80 nginx:1.27' },
        { text: 'List the listening sockets inside the container.', command: 'docker exec web ss -lntp' },
        { text: 'Inspect the port mapping Docker installed on the host.', command: `docker inspect --format '{{json .NetworkSettings.Ports}}' web` }
      ],
      checks: [
        { id: 'm3-l1-c1', label: 'Run the container with a published port', type: 'command', pattern: 'docker run.*-p 8080:80' },
        { id: 'm3-l1-c2', label: 'Inspect the container port mapping', type: 'command', pattern: 'docker inspect.*NetworkSettings.Ports' }
      ],
      hints: [
        'The container listens on 80. The host listens on 8080. Do not "fix" the app to listen on 8080.',
        '`docker inspect` gives the full mapping structure; `docker ps` shows the short form.',
        'If nothing listens inside, the published port has nothing to forward to.'
      ],
      solution: [
        'docker run -d --name web -p 8080:80 nginx:1.27',
        'docker inspect --format \'{{json .NetworkSettings.Ports}}\' web',
        `docker inspect --format '{{json .NetworkSettings.Ports}}' web`,
        'docker exec web ss -lntp'
      ],
      debrief: 'You proved the mapping from both ends. Most port bugs are a mismatch between where the app listens and what the publish rule targets, not a firewall. Next we give the container a name other containers can actually resolve.'
    },
    quiz: {
      question: 'An app listens on 3000 inside the container and you publish `-p 8080:3000`. Which URL works from the host?',
      options: [
        'http://container-name:8080',
        'http://localhost:8080:3000',
        'http://localhost:8080',
        'http://localhost:3000'
      ],
      answer: 2,
      explanation: 'The host port is 8080 and it forwards to container port 3000. The container port is not bound on the host, and the container name is not resolvable from the host by default.'
    }
  },
  'm3-l2': {
    id: 'm3-l2',
    read: {
      lede: 'Names resolve until they do not, and then everything looks like a network outage.',
      body: [
        'Docker writes `/etc/resolv.conf` inside the container. On a user-defined network, it points at an embedded DNS server that knows the names of other containers on that network. That is why `payment-gateway` resolves from `checkout-api` without a search domain. On the default bridge, the embedded DNS is not available and you are back to IPs or links.',
        'Kubernetes takes the same idea further: a pod gets a search path for its namespace and the cluster domain, and a Service name resolves to a ClusterIP. A DNS failure can look like a timeout, a refused connection, or a 502 depending on where the client gives up. Before you blame the app, resolve the name from inside a pod and see whether you get an answer at all.'
      ],
      objectives: [
        'Read the resolver configuration inside a container',
        'Resolve a peer container by name on a user-defined network',
        'Distinguish a name resolution failure from a connection failure'
      ],
      keyIdeas: [
        { title: 'Embedded DNS is scoped', body: 'Docker DNS knows containers on the same user-defined network. Across networks, the name does not exist.' },
        { title: 'Search domains matter', body: 'Kubernetes appends namespace and cluster suffixes. A short name can resolve to something unexpected if the search path is wrong.' }
      ],
      artifact: {
        title: 'DNS check from inside the service',
        language: 'bash',
        code: `docker run -d --name checkout-api vela/demo-api:1.0
docker run -d --name payment-gateway vela/demo-api:1.0
docker exec checkout-api cat /etc/resolv.conf
docker exec checkout-api dig payment-gateway
docker exec checkout-api curl -s http://payment-gateway:8080/healthz
docker exec checkout-api curl -s -o /dev/null http://payment-gateway:8080/healthz`,
        caption: 'Resolve first, connect second. The two failures have different fixes and different owners.'
      }
    },
    lab: {
      brief: 'Stand up two named containers on the same network, resolve one from the other, and read the resolver config that makes it work.',
      context: null,
      steps: [
        { text: 'Start the client container.', command: 'docker run -d --name checkout-api vela/demo-api:1.0' },
        { text: 'Start the dependency container.', command: 'docker run -d --name payment-gateway vela/demo-api:1.0' },
        { text: 'Resolve the dependency by name and inspect resolv.conf from the client.', command: 'docker exec checkout-api dig payment-gateway' }
      ],
      checks: [
        { id: 'm3-l2-c1', label: 'Resolve the peer container by name', type: 'command', pattern: 'docker exec checkout-api dig payment-gateway' },
        { id: 'm3-l2-c2', label: 'Read the container resolver config', type: 'command', pattern: 'docker exec checkout-api cat /etc/resolv.conf' }
      ],
      hints: [
        'Both containers need to be running for the name to exist.',
        'The resolver IP is not 8.8.8.8; it is the embedded DNS server for the Docker network.',
        'If `dig` returns NXDOMAIN, the problem is naming. If it returns an IP but curl fails, the problem is the listener or policy.'
      ],
      solution: [
        'docker run -d --name checkout-api vela/demo-api:1.0',
        'docker run -d --name payment-gateway vela/demo-api:1.0',
        'docker exec checkout-api cat /etc/resolv.conf',
        'docker exec checkout-api dig payment-gateway'
      ],
      debrief: 'The name worked because both containers share a network and an embedded resolver. That is the whole trick behind service discovery, scaled up. When it breaks in Kubernetes, the question is the same: does the name resolve, and if so, to what?'
    },
    quiz: {
      question: '`dig payment-gateway` inside a container returns NXDOMAIN, but the container is running. What is the most likely cause?',
      options: [
        'The DNS TTL has expired',
        'The two containers are not on the same user-defined network',
        'The target container has no CPU limit',
        'The target container is listening on the wrong port'
      ],
      answer: 1,
      explanation: 'Docker embedded DNS only knows names on the same user-defined network. NXDOMAIN points at scope or naming, not at the target process or its port.'
    }
  },
  'm3-l3': {
    id: 'm3-l3',
    read: {
      lede: 'The overlay is just packets in packets until you have to debug the MTU.',
      body: [
        'Each node runs a CNI plugin that gives pods an IP from a node-local CIDR and wires a veth pair into the pod namespace. On the same node, traffic crosses a bridge. Across nodes, it is encapsulated, commonly with VXLAN, and sent to the destination node, where it is decapsulated and delivered. The pod IPs look flat because the overlay hides the hop.',
        'This matters for three failure modes: MTU, routing, and policy. Encapsulation adds header bytes, so an overlay that does not account for them will happily drop large packets while small pings succeed. A broken route makes cross-node traffic fail while same-node traffic works. A policy can block one direction and leave the other open. Always check whether the failure is same-node or cross-node before touching the CNI.'
      ],
      objectives: [
        'Explain the pod-to-pod packet path within and across nodes',
        'Use pod placement and interface output to narrow an overlay failure',
        'Recognize why small requests succeed while large ones hang'
      ],
      keyIdeas: [
        { title: 'Same node is a bridge; cross-node is an overlay', body: 'The symptom set differs. A cross-node-only failure points at encapsulation, routes, or MTU.' },
        { title: 'MTU is a silent killer', body: 'Pings and health checks pass, then a large response stalls. That is fragmentation or a dropped oversized packet, not an app timeout.' }
      ],
      artifact: {
        title: 'Pod network evidence from staging',
        language: 'bash',
        code: `kubectl get pods -n search -o wide
kubectl get nodes -o wide
kubectl exec -n search deploy/search-api -- hostname
kubectl exec -n search deploy/search-api -- ip addr
kubectl exec -n search deploy/search-api -- ip route
crictl pods`,
        caption: 'The pod IP and node column tell you whether this is a local bridge problem or a cross-node overlay problem.'
      }
    },
    lab: {
      brief: 'Map where the search pods actually live and inspect the network namespace of one of them. The goal is to say whether a hypothetical peer is same-node or cross-node.',
      context: { clusterId: 'staging-usw2', namespace: 'search' },
      steps: [
        { text: 'List search pods with node placement and pod IPs.', command: 'kubectl get pods -n search -o wide' },
        { text: 'Inspect the node addresses and pod CIDRs.', command: 'kubectl get nodes -o wide' },
        { text: 'Read the interfaces and routes inside the search API container.', command: 'kubectl exec -n search deploy/search-api -- ip route' }
      ],
      checks: [
        { id: 'm3-l3-c1', label: 'List search pods with node and IP placement', type: 'command', pattern: 'kubectl get pods -n search -o wide' },
        { id: 'm3-l3-c2', label: 'Inspect the pod network namespace', type: 'command', pattern: 'kubectl exec -n search deploy/search-api -- ip' }
      ],
      hints: [
        'The `-o wide` output includes the node name. That is the column you need.',
        'A pod has an eth0, a loopback, and a default route via the node gateway.',
        'If two pods are on the same node, a cross-node overlay bug is not your problem.'
      ],
      solution: [
        'kubectl get pods -n search -o wide',
        'kubectl get nodes -o wide',
        'kubectl exec -n search deploy/search-api -- ip addr',
        'kubectl exec -n search deploy/search-api -- ip route'
      ],
      debrief: 'You now have a placement map and the pod interface view. The CNI is not a mystery box; it is a set of routes and encapsulation rules. When only some pod pairs fail, the answer is usually in the placement difference, not the application.'
    },
    quiz: {
      question: 'Small health checks pass, but large responses from a cross-node pod hang. What should you check first?',
      options: [
        'The application log level',
        'The pod readiness probe timeout',
        'The Service ClusterIP allocation',
        'Overlay MTU and fragmentation on the tunnel interface'
      ],
      answer: 3,
      explanation: 'Small packets fitting under the tunnel MTU while large ones fail is the classic encapsulation MTU symptom. It is a network path failure, not an app logic failure.'
    }
  },
  'm3-l4': {
    id: 'm3-l4',
    read: {
      lede: 'Ingress is a reverse proxy with a Kubernetes API. Egress is a source address you probably do not control.',
      body: [
        'Ingress traffic arrives at a load balancer, hits an ingress controller, and is routed by host and path to a Service, then to ready pod endpoints. The controller is itself a workload with pods, a Service, and config. If it is unhealthy, every hostname behind it fails at once. That is a very different blast radius from one bad pod.',
        `Egress is subtler. Pod traffic leaving the cluster is usually source-NATed to the node IP, so the dependency sees the node, not the pod, and cannot allowlist a single workload without help. Overlay networks can preserve the pod IP, but then the upstream must route it back. When a partner says "we don't see your traffic," establish which source address they see before you change anything. The NAT decision is the architecture.`
      ],
      objectives: [
        'Trace an ingress request from controller Service to pod endpoints',
        'Explain why a backend sees a node IP instead of a pod IP',
        'Choose which component to inspect first for a cluster-wide ingress failure'
      ],
      keyIdeas: [
        { title: 'The controller is a single point of failure by design', body: 'All hostnames share it. Check its pods and Service before debugging individual backends.' },
        { title: 'Source NAT changes the allowlist', body: 'Egress masquerading hides pod identity. Preserving it shifts the routing burden upstream.' }
      ],
      artifact: {
        title: 'Ingress and egress path notes',
        language: 'text',
        code: `client
  -> edge load balancer (TLS terminates here)
  -> ingress-nginx Service (ingress-nginx namespace)
  -> ingress-nginx pods
  -> checkout-api Service (checkout namespace)
  -> ready checkout-api pod endpoints

egress:
pod 10.42.x.x
  -> node SNAT 54.x.x.x
  -> payment provider sees the node address, not the pod`,
        caption: 'Draw this once. Half of "the network is broken" tickets resolve into "we are debugging the wrong hop."'
      }
    },
    lab: {
      brief: 'Inspect the ingress controller Service and the checkout Service from the edge inward, then make a request from a pod to confirm the internal path.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the ingress controller Service and its ports.', command: 'kubectl get svc -n ingress-nginx' },
        { text: 'Describe the checkout Service and note its selector and endpoints.', command: 'kubectl describe svc checkout-api -n checkout' },
        { text: 'Call the checkout health endpoint from another pod.', command: 'kubectl exec -n checkout deploy/checkout-web -- curl -s http://checkout-api.checkout/healthz' }
      ],
      checks: [
        { id: 'm3-l4-c1', label: 'Inspect the ingress controller Service', type: 'command', pattern: 'kubectl get svc -n ingress-nginx' },
        { id: 'm3-l4-c2', label: 'Call the checkout Service from a pod', type: 'command', pattern: 'kubectl exec -n checkout deploy/checkout-web -- curl' }
      ],
      hints: [
        'Start at the edge, not the app. The controller is shared by every hostname.',
        'A Service with no endpoints is a routing problem even if the pods are healthy.',
        'Use the fully qualified name if the short name is ambiguous: `checkout-api.checkout.svc.cluster.local`.'
      ],
      solution: [
        'kubectl get svc -n ingress-nginx',
        'kubectl describe svc checkout-api -n checkout',
        'kubectl exec -n checkout deploy/checkout-web -- curl -s http://checkout-api.checkout/healthz'
      ],
      debrief: 'The path from edge to pod has four checkpoints: load balancer, controller, Service, endpoints. Each has a different owner and a different failure signature. You checked the controller and the Service without touching a manifest, which is the correct order.'
    },
    quiz: {
      question: 'Every hostname behind the ingress returns 502 at once, but pods are healthy. Where do you look first?',
      options: [
        'The ingress controller pods and Service',
        'One backend application log',
        'The DNS TTL for the public hostname',
        'The container image tag'
      ],
      answer: 0,
      explanation: 'A shared edge component failing produces a shared symptom. The controller is the common dependency; a single backend cannot explain every hostname failing together.'
    }
  },
  'm3-l5': {
    id: 'm3-l5',
    read: {
      lede: 'Debug from the name outward: resolver, socket, route, response. In that order.',
      body: [
        'A repeatable network drill beats intuition. First resolve the name. If that fails, stop; it is DNS or policy, not the app. Next check the socket: is something listening on the expected port inside the target container? Then check the route and the policy path. Finally send a request and read the status: connection refused means the packet arrived and nothing accepted it; timeout usually means the packet was dropped or the path is wrong.',
        '`curl -v` is worth more than ten guesses because it tells you which phase failed. `dig` tells you whether the name exists. `ss -lntp` tells you whether the process is actually bound and on which address. A process bound to `127.0.0.1` is unreachable from another pod even though it is "listening." That single detail explains a surprising number of service outages.'
      ],
      objectives: [
        'Run a name-to-socket-to-response debugging sequence',
        'Read `curl` failure phases to separate refused from timed out',
        'Spot a process bound only to loopback'
      ],
      keyIdeas: [
        { title: 'Refused is progress', body: 'A refused connection means the packet reached a host with no listener. A timeout means it likely never got that far.' },
        { title: 'Bind address is part of the config', body: '`127.0.0.1:8080` is not reachable from outside the network namespace. Listen on `0.0.0.0` or the pod IP.' }
      ],
      artifact: {
        title: 'Network debug ladder',
        language: 'bash',
        code: `kubectl exec -n checkout deploy/checkout-web -- dig payment-gateway.payments
kubectl exec -n checkout deploy/checkout-web -- curl -sv http://payment-gateway.payments:9000/health
kubectl exec -n checkout deploy/checkout-web -- curl -s http://payment-gateway.payments:9000/health
kubectl exec -n checkout deploy/checkout-web -- ss -lntp
kubectl exec -n payments deploy/payment-gateway -- ss -lntp
kubectl get pods -n payments -o wide`,
        caption: 'Stop at the first failure. The later commands only make sense if the earlier ones passed.'
      }
    },
    lab: {
      brief: 'From the checkout web pod, walk the path to payment-gateway: resolve it, connect to it, and confirm the listener. Record exactly where the path succeeds or stops.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Resolve the payment gateway name from the checkout namespace.', command: 'kubectl exec -n checkout deploy/checkout-web -- dig payment-gateway.payments' },
        { text: 'Make an HTTP request with verbose connection details.', command: 'kubectl exec -n checkout deploy/checkout-web -- curl -sv http://payment-gateway.payments:9000/health' },
        { text: 'Check what the payment gateway is actually listening on.', command: 'kubectl exec -n payments deploy/payment-gateway -- ss -lntp' }
      ],
      checks: [
        { id: 'm3-l5-c1', label: 'Resolve the dependency from the client pod', type: 'command', pattern: 'kubectl exec -n checkout deploy/checkout-web -- dig payment-gateway' },
        { id: 'm3-l5-c2', label: 'Make a verbose request to the dependency', type: 'command', pattern: 'kubectl exec -n checkout deploy/checkout-web -- curl -sv' }
      ],
      hints: [
        'Run the commands from the client pod, not your workstation. The client namespace is the one that matters.',
        'The Service name includes the namespace when you are outside it: `payment-gateway.payments`.',
        'If the listener shows 127.0.0.1, that is the bug. The app is healthy and unreachable.'
      ],
      solution: [
        'kubectl exec -n checkout deploy/checkout-web -- dig payment-gateway.payments',
        'kubectl exec -n checkout deploy/checkout-web -- curl -sv http://payment-gateway.payments:9000/health',
        'kubectl exec -n payments deploy/payment-gateway -- ss -lntp'
      ],
      debrief: 'The ladder localizes the failure before you change anything. Refused, timeout, and NXDOMAIN are three different incidents with three different owners. The next lab adds a policy that turns a working path into a timeout.'
    },
    quiz: {
      question: 'A pod can resolve a Service name but gets connection refused on the port. What is the most likely cause?',
      options: [
        'The node has no route to the pod CIDR',
        'The name resolves, but nothing is listening on that port in the target container',
        'CoreDNS is returning stale records',
        'The NetworkPolicy is dropping DNS'
      ],
      answer: 1,
      explanation: 'Refused means the packet reached a host and no process accepted it. DNS already worked, so the next check is the listener and the target port, not the resolver.'
    }
  },
  'm3-l6': {
    id: 'm3-l6',
    read: {
      lede: 'A timeout is not a refusal, and a policy is not a firewall you can see in `ss`.',
      body: [
        'NetworkPolicy is enforced by the CNI, usually with iptables or eBPF rules. A default-deny egress policy drops packets, so the client experiences a timeout rather than a refusal. That distinction is the fastest way to tell policy from a dead listener. If DNS also stops working, the policy is probably blocking egress to the resolver, and every name lookup fails before the app even tries to connect.',
        'The safe pattern is deny-all plus explicit allows: DNS to the cluster resolver, then the specific dependency by namespace and port. Test after each policy. A single broad allow-everything rule is the same as no policy with extra paperwork. And remember that policies are additive: once any policy selects a pod for a direction, the default for that direction becomes deny.'
      ],
      objectives: [
        'Distinguish policy-dropped traffic from a refused connection',
        'Apply a default-deny egress policy and observe the symptom',
        'Restore access with a narrow allow rule rather than removing policy'
      ],
      keyIdeas: [
        { title: 'Policy is default-deny once selected', body: 'The first policy that selects a pod for egress makes all other egress denied until explicitly allowed.' },
        { title: 'DNS is egress too', body: 'If you deny egress and forget the resolver, every service name fails and the app looks broken in a confusing way.' }
      ],
      artifact: {
        title: 'Default-deny egress with a DNS allowance',
        language: 'yaml',
        code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-payments-egress
spec:
  podSelector:
    matchLabels: {app: checkout-web}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector:
            matchLabels: {kubernetes.io/metadata.name: kube-system}
      ports:
        - {protocol: UDP, port: 53}`,
        caption: 'This allows DNS and nothing else. The missing payment rule is the point: you add it deliberately, not by default.'
      }
    },
    lab: {
      brief: 'Break egress from checkout-web, prove it is a timeout rather than a refusal, then remove the bad policy and confirm the path returns.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Apply an egress deny policy to the checkout web pods.', command: 'kubectl apply -f /home/sre/labs/netpol-deny-egress.yaml' },
        { text: 'Attempt the payment call and notice it hangs rather than refusing.', command: 'kubectl exec -n checkout deploy/checkout-web -- curl -m 3 -sv http://payment-gateway.payments:9000/health' },
        { text: 'Remove the bad policy and retry the call.', command: 'kubectl delete networkpolicy deny-payments-egress -n checkout' }
      ],
      checks: [
        { id: 'm3-l6-c1', label: 'Apply the egress deny policy', type: 'command', pattern: 'kubectl apply.*netpol-deny-egress' },
        { id: 'm3-l6-c2', label: 'Delete the bad egress policy', type: 'command', pattern: 'kubectl delete networkpolicy deny-payments-egress' }
      ],
      hints: [
        'Use `curl -m 3` so the terminal does not hang forever.',
        'A timeout with a resolved name is the policy signature. A refusal would mean the packet arrived.',
        'Deleting the policy is the fast rollback. The durable fix is a narrow allow rule for the payment namespace and port.'
      ],
      solution: [
        'kubectl apply -f /home/sre/labs/netpol-deny-egress.yaml',
        'kubectl exec -n checkout deploy/checkout-web -- curl -m 3 -sv http://payment-gateway.payments:9000/health',
        'kubectl delete networkpolicy deny-payments-egress -n checkout',
        'kubectl exec -n checkout deploy/checkout-web -- curl -m 3 -s http://payment-gateway.payments:9000/health'
      ],
      debrief: 'You separated policy from listener failure using the symptom, not a hunch. The fast fix removed the policy, which is acceptable in an incident; the durable fix is an explicit allow for the dependency. In Module 8 you will write that policy properly.'
    },
    quiz: {
      question: 'After applying a default-deny egress policy, every service lookup fails before any HTTP call. What did you probably forget?',
      options: [
        'Set a readiness probe on CoreDNS',
        'Increase the pod memory limit',
        'Allow egress to the cluster DNS resolver on UDP 53',
        'Allow ingress to the ingress controller'
      ],
      answer: 2,
      explanation: 'DNS is egress. A deny-all that omits the resolver breaks name resolution first, so the app appears to fail before it can connect to anything.'
    }
  },
  'm4-l1': {
    id: 'm4-l1',
    read: {
      lede: 'The writable layer is a scratch pad with a countdown timer.',
      body: [
        'Every container gets a thin writable layer on top of the read-only image layers. Writes go through copy-on-write: the first change to a file copies it up, and the change lands in the writable layer. That layer dies with the container. Restarting the same container keeps it; removing and recreating the container does not. This is why a log file or an uploaded asset written inside the container disappears on the next deploy.',
        'That behavior is often correct. Application code and static assets should be immutable. Logs should go to stdout so the platform can collect them. Anything that must survive belongs on a volume or in an external service. Use `docker inspect` to find the writable layer and confirm whether the app is storing state where you think it is.'
      ],
      objectives: [
        'Show that container writes live in the writable layer, not the image',
        'Locate the writable layer and explain what is lost on recreate',
        'Decide which data must move to a volume'
      ],
      keyIdeas: [
        { title: 'Restart is not recreate', body: 'A restart keeps the same container and its writable layer. A new container starts from the image and loses it.' },
        { title: 'Stdout is the log contract', body: 'Writing logs to a file inside the container makes them invisible to the platform and doomed to deletion.' }
      ],
      artifact: {
        title: 'Writable-layer proof',
        language: 'bash',
        code: `docker run -d --name scratch alpine:3.20 sleep 3600
docker exec scratch sh -c 'echo temporary > /data.txt'
docker inspect --format '{{.GraphDriver.Data.UpperDir}}' scratch
docker exec scratch cat /data.txt
docker rm -f scratch
docker run --name scratch alpine:3.20 cat /data.txt`,
        caption: 'The last command fails because the file only existed in the container that wrote it. That failure is the lesson.'
      }
    },
    lab: {
      brief: 'Write a file inside a container, inspect where the writable layer lives, then remove and recreate the container to watch the data vanish. This is the cheapest data-loss demo you will ever run.',
      context: null,
      steps: [
        { text: 'Start a container and write a file into its filesystem.', command: `docker run -d --name scratch alpine:3.20 sleep 3600 && docker exec scratch sh -c 'echo temporary > /data.txt'` },
        { text: 'Ask Docker where the writable layer lives.', command: `docker inspect --format '{{.GraphDriver.Data.UpperDir}}' scratch` },
        { text: 'Remove the container and try to read the file from a fresh one.', command: 'docker rm -f scratch && docker run --rm --name scratch alpine:3.20 cat /data.txt' }
      ],
      checks: [
        { id: 'm4-l1-c1', label: 'Write a file in the container writable layer', type: 'command', pattern: 'docker exec scratch sh -c' },
        { id: 'm4-l1-c2', label: 'Inspect the writable layer location', type: 'command', pattern: 'docker inspect.*UpperDir' }
      ],
      hints: [
        'The UpperDir is the writable layer on the host. That is where the file actually lives.',
        'Removing the container removes the writable layer. That is not a bug.',
        'If you need the file to survive, mount a volume before you write it.'
      ],
      solution: [
        `docker run -d --name scratch alpine:3.20 sleep 3600`,
        `docker exec scratch sh -c 'echo temporary > /data.txt'`,
        `docker inspect --format '{{.GraphDriver.Data.UpperDir}}' scratch`,
        'docker rm -f scratch',
        'docker run --rm alpine:3.20 cat /data.txt'
      ],
      debrief: 'You watched ephemeral storage behave exactly as designed. The file was never in the image, so a new container could not see it. Most "the container lost my data" reports are this, with a database or an upload directory on the wrong side of the volume boundary.'
    },
    quiz: {
      question: 'A service writes uploaded files to `/app/uploads` inside the container. What happens on the next deploy?',
      options: [
        'The files are lost when the old container is replaced',
        'The files are committed into the new image automatically',
        'The files move to the node and survive the deploy',
        'The files are copied to the readiness probe path'
      ],
      answer: 0,
      explanation: 'The writable layer belongs to the container, not the image or the node. A new container starts from the image, so anything not on a volume disappears.'
    }
  },
  'm4-l2': {
    id: 'm4-l2',
    read: {
      lede: 'A volume is a promise that the data outlives the process. Keep the promise small.',
      body: [
        'A bind mount maps a host path into the container. It is simple, fast, and inherits host permissions, which is why a non-root container can fail to write to a directory that looked fine on the host. A named volume is managed by Docker and lives outside any container; it survives removal and can be backed up. tmpfs lives in memory and is gone on stop, which is useful for scratch data and terrible for anything you care about.',
        'The judgment call is scope. Mount the narrowest path that needs to persist, not `/app`. Mounting over application code hides the image contents and makes the runtime depend on the host. Mounting a whole home directory leaks credentials into the container. A good mount is explicit, read-only when possible, and backed by a documented backup or replication story.'
      ],
      objectives: [
        'Mount host data into a container and verify the source path',
        'Explain the permission failure mode of bind mounts',
        'Choose bind, named volume, or tmpfs for a given data class'
      ],
      keyIdeas: [
        { title: 'Mount scope is a security boundary', body: 'A narrow mount limits what a compromised container can read or overwrite. `/app` or `/` is how you lose the host.' },
        { title: 'Permissions cross the boundary', body: 'Bind mounts use host UIDs. A container running as UID 1000 cannot write to a root-owned directory without help.' }
      ],
      artifact: {
        title: 'Data persistence decision table',
        language: 'text',
        code: `data class          primitive        survives recreate?  backup owner
source code         image layer      n/a                 build pipeline
logs                stdout           n/a                 log platform
scratch cache       tmpfs            no                  none
uploads             named volume     yes                 app team
config              ConfigMap/secret yes                 platform
database files      PVC              yes                 data team`,
        caption: 'Pick the primitive from the data class, not from what is convenient at 1 AM.'
      }
    },
    lab: {
      brief: 'Mount a host directory into a container, write proof, restart the container, and read it back from the host. Then inspect the mount the runtime actually created.',
      context: null,
      steps: [
        { text: 'Run a container with a bind mount to the lab data directory.', command: 'docker run -d --name stateful -v /home/sre/labs/data:/data alpine:3.20 sleep 3600' },
        { text: 'Write a file through the mount.', command: `docker exec stateful sh -c 'echo proof > /data/proof.txt'` },
        { text: 'Inspect the mount source and read the file from the host.', command: 'cat /home/sre/labs/data/proof.txt' }
      ],
      checks: [
        { id: 'm4-l2-c1', label: 'Run a container with a host bind mount', type: 'command', pattern: 'docker run.*-v /home/sre/labs/data:/data' },
        { id: 'm4-l2-c2', label: 'Write proof data through the mount', type: 'command', pattern: 'docker exec stateful sh -c' }
      ],
      hints: [
        'Create `/home/sre/labs/data` first if it does not exist; Docker may create it as root.',
        'The container path is `/data`; the host path is the source before the colon.',
        'If the write fails with permission denied, the host directory owner is the clue.'
      ],
      solution: [
        'mkdir -p /home/sre/labs/data',
        'docker run -d --name stateful -v /home/sre/labs/data:/data alpine:3.20 sleep 3600',
        `docker exec stateful sh -c 'echo proof > /data/proof.txt'`,
        `docker inspect --format '{{json .Mounts}}' stateful`,
        'cat /home/sre/labs/data/proof.txt'
      ],
      debrief: 'The data survived because it was never inside the container. That is the entire value of a volume. The operational question moves from "is the container healthy?" to "is the volume backed up, and who owns the host path?"'
    },
    quiz: {
      question: 'A container running as UID 1000 cannot write to a bind-mounted host directory. What is the best explanation?',
      options: [
        'Bind mounts are always read-only',
        'The container needs a readiness probe to write files',
        'Docker volumes do not support non-root users',
        'The host directory is owned by root with permissions that exclude UID 1000'
      ],
      answer: 3,
      explanation: 'Bind mounts pass host ownership through. The container UID must have write permission on the host path, or the mount must be prepared with the right ownership.'
    }
  },
  'm4-l3': {
    id: 'm4-l3',
    read: {
      lede: 'A StatefulSet is a promise about names, order, and storage. Break one and the app notices.',
      body: [
        'StatefulSets give each replica a stable ordinal name, a stable DNS name through a headless Service, and usually its own PVC. Pods are created in order and terminated in reverse order by default. That identity is the point: a database replica needs to come back as the same member, not as a random pod with a new name and a fresh empty volume.',
        'The cost is slower rollouts and more operational care. A StatefulSet cannot just surge a new replica with a conflicting identity; it updates one at a time and waits. If a member is unhealthy, the controller may stall the whole update. This is why "just delete the pod" is a much bigger decision here than it is for a Deployment. Check the ordered status and the PVC before you intervene.'
      ],
      objectives: [
        'Read StatefulSet ordinal identity and headless Service DNS',
        'Verify that each replica has its own PVC',
        'Explain why ordered updates are slower and safer for stateful apps'
      ],
      keyIdeas: [
        { title: 'Identity beats replaceability', body: 'A StatefulSet preserves name and storage across restarts. That is what lets a quorum member rejoin as itself.' },
        { title: 'The headless Service provides identity', body: 'Without a headless Service, peers have no stable DNS names to gossip with.' }
      ],
      artifact: {
        title: 'StatefulSet manifest for a session store',
        language: 'yaml',
        code: `apiVersion: apps/v1
kind: StatefulSet
metadata: {name: session-store, namespace: identity}
spec:
  serviceName: session-store
  replicas: 3
  selector: {matchLabels: {app: session-store}}
  template:
    metadata: {labels: {app: session-store}}
    spec:
      containers:
        - name: session-store
          image: vela/session-cache:v7.2.1
          ports: [{containerPort: 6379}]`,
        caption: 'The `serviceName` points at a headless Service. Without it, the pod DNS names that peers rely on do not exist.'
      }
    },
    lab: {
      brief: 'Apply a small StatefulSet in the identity namespace, then read its ordinal pods and the storage claim each one owns. Do not scale it yet; observe first.',
      context: { clusterId: 'staging-usw2', namespace: 'identity' },
      steps: [
        { text: 'Apply the StatefulSet manifest from the lab directory.', command: 'kubectl apply -f /home/sre/labs/manifests/session-store.yaml' },
        { text: 'List the StatefulSet and its pods in order.', command: 'kubectl get statefulsets -n identity' },
        { text: 'Inspect the pod identity and storage claims.', command: 'kubectl get pods -n identity -l app=session-store -o wide' }
      ],
      checks: [
        { id: 'm4-l3-c1', label: 'Apply the StatefulSet manifest', type: 'command', pattern: 'kubectl apply.*session-store.yaml' },
        { id: 'm4-l3-c2', label: 'Read the StatefulSet status', type: 'command', pattern: 'kubectl get statefulsets -n identity' }
      ],
      hints: [
        'StatefulSet pods are named with ordinals: `-0`, `-1`, `-2`. That is the identity.',
        'The headless Service must exist for stable DNS, even if you are not testing DNS yet.',
        'Each replica should have a PVC named after the pod and the volume claim template.'
      ],
      solution: [
        'kubectl apply -f /home/sre/labs/manifests/session-store.yaml',
        'kubectl get statefulsets -n identity',
        'kubectl get pods -n identity -l app=session-store -o wide',
        'kubectl get pvc -n identity'
      ],
      debrief: 'You created the one workload where names and disks are part of the contract. A Deployment would have given you random pod names and shared or missing storage. The next lesson goes one level down, to the PV and PVC objects that make that storage request real.'
    },
    quiz: {
      question: 'Why does a StatefulSet usually need a headless Service?',
      options: [
        'To expose the pods on a public load balancer',
        'To encrypt traffic between pods',
        'To give each pod a stable DNS identity for peer discovery',
        'To load balance traffic evenly across replicas'
      ],
      answer: 2,
      explanation: 'A headless Service returns pod addresses and enables per-pod DNS names. Stateful peers need stable identities, not a single virtual IP.'
    }
  },
  'm4-l4': {
    id: 'm4-l4',
    read: {
      lede: 'A PVC is a request. Whether it binds is a conversation with storage you may not control.',
      body: [
        'A PersistentVolume is a piece of storage. A PVC is a namespaced request for storage with a size and access mode. A StorageClass tells the cluster how to provision one dynamically. The PVC binds to a PV that satisfies its request, and the pod mounts the PVC. If no class can satisfy the request, the PVC stays Pending and the pod stays Pending with it.',
        'Access modes are the field people misread. `ReadWriteOnce` means the volume can be mounted read-write by a single node, not a single pod. `ReadOnlyMany` and `ReadWriteMany` depend on the driver. Reclaim policy decides what happens when the claim is deleted: `Delete` removes the backing volume, `Retain` leaves it for manual recovery. Check both before you delete a claim you did not create.'
      ],
      objectives: [
        'Trace the PVC to PV binding and the StorageClass that provisioned it',
        'Read access modes and reclaim policy before deleting anything',
        'Diagnose a Pending PVC and its effect on the pod'
      ],
      keyIdeas: [
        { title: 'PVC Pending means the pod cannot start', body: 'The scheduler cannot place a pod whose volume is unbound. Fix the claim, not the pod.' },
        { title: 'Reclaim policy is the data-loss switch', body: '`Delete` can remove the backing disk when the claim goes away. `Retain` preserves it for manual cleanup.' }
      ],
      artifact: {
        title: 'PVC for analytics scratch data',
        language: 'yaml',
        code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: analytics-data
  namespace: data
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: gp3
  resources:
    requests:
      storage: 20Gi`,
        caption: 'Request only what the workload needs. A 500Gi claim that binds and idles is a monthly bill with a dashboard nobody reads.'
      }
    },
    lab: {
      brief: 'Create a PVC in the data namespace, confirm it binds, and read the PV and StorageClass behind it. Then describe the claim as if you were handing it to another operator.',
      context: { clusterId: 'staging-usw2', namespace: 'data' },
      steps: [
        { text: 'Apply the PVC manifest.', command: 'kubectl apply -f /home/sre/labs/manifests/analytics-data-pvc.yaml' },
        { text: 'Check the claim status and the bound volume.', command: 'kubectl get pvc -n data' },
        { text: 'Read the bound claim and its reclaim policy.', command: 'kubectl describe pvc analytics-data -n data' }
      ],
      checks: [
        { id: 'm4-l4-c1', label: 'Apply the PVC manifest', type: 'command', pattern: 'kubectl apply.*analytics-data-pvc' },
        { id: 'm4-l4-c2', label: 'Read the bound PVC and PV', type: 'command', pattern: 'kubectl get pvc -n data' }
      ],
      hints: [
        'A PVC that stays Pending usually has no matching StorageClass or no capacity.',
        '`kubectl describe pvc` shows the provisioning events and the binding target.',
        'The PV is cluster-scoped; the PVC is namespaced. That is why `-n data` disappears on the PV command.'
      ],
      solution: [
        'kubectl apply -f /home/sre/labs/manifests/analytics-data-pvc.yaml',
        'kubectl get pvc -n data',
        'kubectl get pv',
        'kubectl describe pvc analytics-data -n data'
      ],
      debrief: 'You connected a workload request to a storage class and a physical volume. The important habits are reading the reclaim policy and knowing that deleting a PVC can delete data. Most storage incidents are one of those two facts discovered too late.'
    },
    quiz: {
      question: 'A PVC is Pending and the pod using it is also Pending. What should you fix first?',
      options: [
        'The Service selector',
        'The PVC binding problem, because the pod cannot schedule without its volume',
        'The pod readiness probe',
        'The container image tag'
      ],
      answer: 1,
      explanation: 'The volume claim gates scheduling. A pod with an unbound PVC has no node that can satisfy its storage request, so changing the app or probe is wasted work.'
    }
  },
  'm4-l5': {
    id: 'm4-l5',
    read: {
      lede: 'Crash-consistent means the disk was copied mid-sentence. Application-consistent means you asked it to pause.',
      body: [
        'A volume snapshot captures the block device at a point in time. If the application was writing, the snapshot is crash-consistent: it looks like a power cut, and the app may need recovery on restore. That is often acceptable for stateless caches and often not acceptable for a database. Application-consistent backups add a quiesce step, a flush, or a hook that freezes writes long enough to snapshot.',
        'Kubernetes exposes snapshots through the VolumeSnapshot API and a CSI driver. The snapshot object references a PVC and a snapshot class, and the driver does the work. Two operational details matter: the snapshot must complete before you trust it, and you must test restore, not just creation. A snapshot that exists but cannot restore is a very confident way to fail a DR review.'
      ],
      objectives: [
        'Explain the difference between crash-consistent and application-consistent snapshots',
        'Inspect VolumeSnapshot objects and their readiness',
        'Run a PVC-scoped backup and verify the result'
      ],
      keyIdeas: [
        { title: 'Snapshot then verify', body: 'Creation is not verification. Check the ready status and restore into a scratch namespace before the real incident.' },
        { title: 'Quiesce is an app contract', body: 'The storage layer cannot know how to flush your database. The backup hook has to come from the app or an operator.' }
      ],
      artifact: {
        title: 'Volume snapshot request',
        language: 'yaml',
        code: `apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: analytics-data-20261202
  namespace: data
spec:
  volumeSnapshotClassName: csi-gp3-snap
  source:
    persistentVolumeClaimName: analytics-data`,
        caption: 'The snapshot points at a claim, not a pod. That is why it survives the workload that wrote the data.'
      }
    },
    lab: {
      brief: 'Inspect the existing volume snapshots in the data namespace, then create a PVC-scoped backup through the platform tool and verify it is recorded as a restore point.',
      context: { clusterId: 'staging-usw2', namespace: 'data' },
      steps: [
        { text: 'List volume snapshots across namespaces.', command: 'kubectl get volumesnapshot -A' },
        { text: 'Create a PVC-scoped backup for the data namespace.', command: 'vela backup create --namespace data --type pvc' },
        { text: 'Verify the new restore point and its scope.', command: 'vela backup verify rp-004' }
      ],
      checks: [
        { id: 'm4-l5-c1', label: 'Inspect existing volume snapshots', type: 'command', pattern: 'kubectl get volumesnapshot' },
        { id: 'm4-l5-c2', label: 'Create a PVC backup for the data namespace', type: 'command', pattern: 'vela backup create.*--type pvc' }
      ],
      hints: [
        'A snapshot in progress is not a restore point yet; check readiness.',
        'The platform tool wraps the same engine as the Kubernetes objects. Use it for the drill, then inspect the result.',
        'Verify means checksum and object count, not "the command exited zero."'
      ],
      solution: [
        'kubectl get volumesnapshot -A',
        'kubectl get pvc -n data',
        'vela backup create --namespace data --type pvc',
        'vela backup verify rp-004'
      ],
      debrief: 'You created a snapshot and verified it as a restore point. The gap between those two ideas is where DR programs die. The next lab removes the workload and makes you restore the data, which is the only proof that matters.'
    },
    quiz: {
      question: 'A database snapshot is crash-consistent but not application-consistent. What is the risk on restore?',
      options: [
        'The snapshot cannot be mounted at all',
        'The PVC access mode changes to ReadOnlyMany',
        'The snapshot is deleted automatically after 24 hours',
        'The database may need crash recovery and could lose recent committed writes'
      ],
      answer: 3,
      explanation: 'A crash-consistent image is like a power cut. The app may recover, but in-flight and recently committed transactions can be missing or need replay.'
    }
  },
  'm4-l6': {
    id: 'm4-l6',
    read: {
      lede: 'The data is gone. The first question is not "restore?" It is "what exactly is gone?"',
      body: [
        'Data loss has a shape. A deleted PVC is different from a wiped directory, which is different from a workload that was writing to ephemeral storage all along. Before restoring, identify the scope: which namespace, which claim, which time window, and which objects. A restore that is broader than the loss can overwrite good data and turn one incident into two.',
        'The restore itself is a runbook, not a button. Pick a restore point whose scope matches, preflight the target for capacity and conflicts, restore into a staging target if possible, then verify object counts and checksums before pointing traffic at it. Record the RPO and RTO you actually achieved. "Restore completed" is a claim; "the ledger row count matches and the checksum matches" is evidence.'
      ],
      objectives: [
        'Scope a data-loss incident before choosing a restore point',
        'Restore a namespace-scoped PVC backup and verify the workload',
        'Measure the achieved RPO and RTO instead of assuming the target'
      ],
      keyIdeas: [
        { title: 'Scope before restore', body: 'Restoring more than you lost can overwrite healthy data. Match the restore point scope to the damage.' },
        { title: 'Verification is the deliverable', body: 'Object counts, checksums, and a passing smoke test. Without them, the restore is a rumour with a progress bar.' }
      ],
      artifact: {
        title: 'Restore preflight checklist',
        language: 'text',
        code: `incident: ledger-worker lost PVC data
scope: payments namespace, PVC ledger-data
restore point: rp-002 (PVC, scope payments+checkout)
target: staging-usw2 / payments
preflight:
  - target capacity available
  - no conflicting PVC with the same name
  - workload scaled down or drained
  - backup verified and immutable
verify:
  - object count matches source
  - checksum matches restore point
  - ledger-worker ready and processing`,
        caption: 'The preflight is what keeps a restore from becoming a second outage. The verify section is what lets you close the incident.'
      }
    },
    lab: {
      brief: 'The payments ledger lost its PVC-backed data in staging. Find a PVC restore point, restore the namespace, and confirm the workload is running again. Then state the RPO you actually got.',
      context: { clusterId: 'staging-usw2', namespace: 'payments' },
      steps: [
        { text: 'Inspect the affected workload and its logs.', command: 'kubectl get pods -n payments' },
        { text: 'List restore points and pick the PVC backup with the right scope.', command: 'vela backup list' },
        { text: 'Restore the payments namespace from the PVC restore point.', command: 'vela backup restore rp-002 --namespace payments --target staging-usw2' }
      ],
      checks: [
        { id: 'm4-l6-c1', label: 'Restore the namespace from a PVC restore point', type: 'command', pattern: 'vela backup restore rp-002' },
        { id: 'm4-l6-c2', label: 'Confirm the restored payments workload is present', type: 'command', pattern: 'kubectl get pods -n payments' }
      ],
      hints: [
        'rp-002 is a PVC restore point with scope payments and checkout. Read the scope before you restore.',
        'Restore into staging first. The target matters as much as the source.',
        'After the restore, verify the workload and the data, not just the command output.'
      ],
      solution: [
        'kubectl get pods -n payments',
        'vela backup list',
        'vela backup verify rp-002',
        'vela backup restore rp-002 --namespace payments --target staging-usw2',
        'kubectl get pods -n payments -o wide'
      ],
      debrief: 'You restored the smallest scope that matched the loss and verified the workload afterward. The RPO is the distance between the restore point and the incident; the RTO is the time you spent. Write both down, because "we restored it" without a number is not a DR result.'
    },
    quiz: {
      question: 'A single PVC is corrupted, but a full-namespace restore point from an hour ago is available. What is the safest first move?',
      options: [
        'Scope the loss to the PVC and restore that claim or a matching backup into a safe target',
        'Restore the whole namespace immediately to the latest point',
        'Delete the namespace so the controller recreates it',
        'Scale the workload to zero and call it contained'
      ],
      answer: 0,
      explanation: 'A broader restore can overwrite healthy data and expand the blast radius. Match the restore scope to the loss, verify in a safe target, then cut over.'
    }
  },
  'm5-l1': {
    id: 'm5-l1',
    read: {
      lede: 'Kubernetes does not run your pods. It runs a loop that makes reality match the file.',
      body: [
        'Every object has a spec, which is what you asked for, and a status, which is what the controllers currently observe. You write the spec. The controller compares it with reality and takes a step. That is reconciliation, and it never stops. Delete a pod owned by a ReplicaSet and the ReplicaSet creates another one, because the desired count is still three.',
        'This is why `kubectl apply` feels passive and behaves actively. The API server stores your intent; the controllers do the work asynchronously. A successful apply does not mean the change is live. It means the object was accepted. Read status and events if you want to know whether reconciliation succeeded, and never assume a zero exit code from apply is the same as a healthy workload.'
      ],
      objectives: [
        'Explain spec versus status and the reconciliation loop',
        'Scale a Deployment and watch the ReplicaSet restore the desired count',
        'Distinguish an accepted write from a completed rollout'
      ],
      keyIdeas: [
        { title: 'Apply is a write, not a deploy', body: 'The API server accepts intent. Controllers converge later, and they can fail without the apply command knowing.' },
        { title: 'Controllers are stubborn', body: 'A deleted owned pod is recreated. To stop it, change the owner or scale the owner down, not the pod.' }
      ],
      artifact: {
        title: 'Desired-state note for a scale change',
        language: 'yaml',
        code: `apiVersion: apps/v1
kind: Deployment
metadata: {name: checkout-web, namespace: checkout}
spec:
  replicas: 3
  selector: {matchLabels: {app: checkout-web}}
  template:
    metadata: {labels: {app: checkout-web}}
    spec:
      containers:
        - name: checkout-web
          image: vela/checkout-web:v4.8.0`,
        caption: 'The only thing that changed here is `replicas`. Everything else is the contract the ReplicaSet uses to own pods.'
      }
    },
    lab: {
      brief: 'Scale checkout-web in staging from its current size to three replicas, then prove the controller created the pods. Leave it at three; the check reads the spec.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the current desired and ready replicas.', command: 'kubectl get deployment checkout-web -n checkout' },
        { text: 'Scale the Deployment to three replicas.', command: 'kubectl scale deployment/checkout-web -n checkout --replicas=3' },
        { text: 'Confirm the pods match the new desired count.', command: 'kubectl get pods -n checkout -l app=checkout-web' }
      ],
      checks: [
        { id: 'm5-l1-c1', label: 'Scale checkout-web to three replicas', type: 'command', pattern: 'kubectl scale deployment/checkout-web.*--replicas=3' },
        { id: 'm5-l1-c2', label: 'Workload reports three desired replicas', type: 'state', predicate: 'workload-replicas', workload: 'checkout-web', replicas: 3, clusterId: 'staging-usw2' }
      ],
      hints: [
        'The Deployment owns the ReplicaSet; the ReplicaSet owns the pods. Scale the Deployment.',
        'One command changes the spec. The controller does the rest on the next reconcile.',
        'Check the READY column against the desired count, not just whether pods exist.'
      ],
      solution: [
        'kubectl get deployment checkout-web -n checkout',
        'kubectl scale deployment/checkout-web -n checkout --replicas=3',
        'kubectl get pods -n checkout -l app=checkout-web'
      ],
      debrief: 'You changed intent and let the controller do the work. That is the core Kubernetes interaction, and it is deliberately indirect. The next lesson follows the ownership chain one level down so you know which object to inspect when a pod misbehaves.'
    },
    quiz: {
      question: 'You scale a Deployment from 2 to 4, but no new pods appear. Which object do you inspect next?',
      options: [
        'The container image digest',
        'The ReplicaSet and its events, because it owns pod creation',
        'The Service, because it owns the endpoints',
        'The node kubelet logs only'
      ],
      answer: 1,
      explanation: 'The Deployment delegates to a ReplicaSet. If the spec updated but pods did not, the ReplicaSet is the next link in the chain.'
    }
  },
  'm5-l2': {
    id: 'm5-l2',
    read: {
      lede: 'A pod has an owner. Knowing the owner is knowing where to look.',
      body: [
        'A Deployment does not create pods directly. It creates a ReplicaSet, and the ReplicaSet creates pods with an ownerReference. The chain matters because each level has a different failure mode: a bad Deployment template creates a bad ReplicaSet, a bad ReplicaSet count creates too few pods, and a pod can be individually stuck without either parent being wrong.',
        'When you delete a pod owned by a ReplicaSet, it comes back with a new name. That is expected. If you want the pod gone for good, scale the owner down or delete the owner. The ownership chain also explains rollout behavior: a new ReplicaSet is created for a new template, and the old one is scaled down gradually. If you cannot tell which ReplicaSet is current, you cannot reason about a rollout.'
      ],
      objectives: [
        'Trace a pod up through ReplicaSet to Deployment',
        'Read ownerReferences instead of guessing from the name',
        'Use labels to select the pods that belong to one rollout'
      ],
      keyIdeas: [
        { title: 'Names are hints; owner references are facts', body: 'A pod name often includes the ReplicaSet hash, but the ownerReference is the authoritative link.' },
        { title: 'Two ReplicaSets during a rollout', body: 'The old and new sets coexist briefly. That is how a rolling update keeps capacity available.' }
      ],
      artifact: {
        title: 'Ownership chain for checkout-web',
        language: 'text',
        code: `Deployment/checkout-web
  selector: app=checkout-web
  template hash: 7d9f2c
  |
  +-- ReplicaSet/checkout-web-7d9f2c   desired 2, ready 2
        |
        +-- Pod/checkout-web-7d9f2c-x2k4p   Running, ready
        +-- Pod/checkout-web-7d9f2c-m8q7r   Running, ready

old ReplicaSet/checkout-web-5b1a0  desired 0, ready 0`,
        caption: 'This is the picture to draw when a rollout is half-finished. Two sets, one desired count, one template hash.'
      }
    },
    lab: {
      brief: 'Walk the ownership chain for checkout-web in staging. Read the Deployment selector, list the ReplicaSets it owns, and list the pods under the current set.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the Deployment selector and template labels.', command: 'kubectl get deployment checkout-web -n checkout -o yaml' },
        { text: 'List the ReplicaSets for the workload.', command: 'kubectl get replicasets -n checkout -l app=checkout-web' },
        { text: 'List the pods and their labels.', command: 'kubectl get pods -n checkout -l app=checkout-web --show-labels' }
      ],
      checks: [
        { id: 'm5-l2-c1', label: 'List the ReplicaSets for checkout-web', type: 'command', pattern: 'kubectl get replicasets -n checkout' },
        { id: 'm5-l2-c2', label: 'List the pods with their labels', type: 'command', pattern: 'kubectl get pods -n checkout -l app=checkout-web --show-labels' }
      ],
      hints: [
        'The ReplicaSet name contains the pod-template hash. That hash changes with the template.',
        'Owner references live in the pod YAML under `metadata.ownerReferences`.',
        'Use `--show-labels`; the labels are how the Service finds the pods later.'
      ],
      solution: [
        'kubectl get deployment checkout-web -n checkout -o yaml',
        'kubectl get replicasets -n checkout -l app=checkout-web',
        'kubectl get pods -n checkout -l app=checkout-web --show-labels'
      ],
      debrief: 'You can now point at the exact object that owns a pod. That sounds academic until a rollout leaves two ReplicaSets and one of them is failing. The chain is the map; labels are the roads.'
    },
    quiz: {
      question: 'You delete a pod owned by a ReplicaSet. What happens next?',
      options: [
        'The Service stops routing traffic permanently',
        'The pod stays gone because deletion is final',
        'The ReplicaSet creates a replacement to restore the desired count',
        'The Deployment is deleted'
      ],
      answer: 2,
      explanation: 'The ReplicaSet reconciles count. Deleting a pod is a temporary change unless you change the owner or scale it down.'
    }
  },
  'm5-l3': {
    id: 'm5-l3',
    read: {
      lede: 'Apply writes intent. Diff tells you what that intent will actually change.',
      body: [
        'A manifest has four fields Kubernetes will reject you for missing: `apiVersion`, `kind`, `metadata.name`, and a valid spec for that kind. Everything else has defaults, and those defaults are where surprises live. `kubectl diff` compares the file against live state before you apply, which turns a blind write into a reviewable change. It is not a security control, but it is the cheapest way to catch an accidental image tag or replica count.',
        '`kubectl apply` records the last applied configuration in an annotation and merges fields. That is why removing a field from the file does not always remove it from the object; you may need `kubectl apply --prune` or an explicit patch. For a first manifest, keep it small, apply it to staging, read the diff, then delete it. The point of the lab is not the YAML. It is the habit of looking before writing.'
      ],
      objectives: [
        'Validate and diff a manifest against live cluster state',
        'Apply a Deployment and confirm it was created as written',
        'Delete the object cleanly and explain what apply does not revert'
      ],
      keyIdeas: [
        { title: 'Diff before apply', body: 'A diff shows the fields that will change, including defaults you did not write. Read it before the API server does.' },
        { title: 'Apply merges', body: 'Removing a field from the file does not necessarily remove it from the object. That is a separate patch or prune operation.' }
      ],
      artifact: {
        title: 'Canary Deployment manifest',
        language: 'yaml',
        code: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-canary
  namespace: checkout
spec:
  replicas: 1
  selector: {matchLabels: {app: checkout-canary}}
  template:
    metadata: {labels: {app: checkout-canary}}
    spec:
      containers:
        - name: checkout-canary
          image: vela/checkout-api:v2.14.1`,
        caption: 'A canary is a separate Deployment with a separate selector. Never point the existing Service at it until you mean it.'
      }
    },
    lab: {
      brief: 'Review the canary manifest, diff it against staging, apply it, and confirm the object exists. Then delete it so the namespace is clean for the next lesson.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Diff the manifest against the live cluster before writing.', command: 'kubectl diff -f /home/sre/labs/manifests/checkout-canary.yaml' },
        { text: 'Apply the manifest.', command: 'kubectl apply -f /home/sre/labs/manifests/checkout-canary.yaml' },
        { text: 'Confirm the Deployment exists and read its status.', command: 'kubectl get deployment checkout-canary -n checkout' }
      ],
      checks: [
        { id: 'm5-l3-c1', label: 'Diff the manifest before applying', type: 'command', pattern: 'kubectl diff -f .*checkout-canary' },
        { id: 'm5-l3-c2', label: 'Apply the canary manifest', type: 'command', pattern: 'kubectl apply -f .*checkout-canary' }
      ],
      hints: [
        'Diff exits with a non-zero code when there are changes. That is normal, not a failure.',
        'A missing `metadata.namespace` puts the object in the current context namespace, which may not be checkout.',
        'After apply, the object exists even if the pods are still starting. Read status for the rest.'
      ],
      solution: [
        'kubectl diff -f /home/sre/labs/manifests/checkout-canary.yaml',
        'kubectl apply -f /home/sre/labs/manifests/checkout-canary.yaml',
        'kubectl get deployment checkout-canary -n checkout',
        'kubectl delete deployment checkout-canary -n checkout'
      ],
      debrief: 'You reviewed before writing and verified after. That looks slow until the first time a diff catches a wrong namespace. The canary is a separate Deployment for a reason; in Module 9 you will shift traffic to it deliberately.'
    },
    quiz: {
      question: 'You remove a field from a manifest and re-run `kubectl apply`. What is the safest expectation?',
      options: [
        'The field may remain on the live object because apply merges rather than replaces',
        'The field is always removed immediately',
        'The object is recreated from scratch',
        'The API server rejects the file'
      ],
      answer: 0,
      explanation: 'Apply is a merge based on the last applied config. Removing a field from the file does not guarantee removal from the object; check the diff and patch explicitly if needed.'
    }
  },
  'm5-l4': {
    id: 'm5-l4',
    read: {
      lede: 'Labels are how Kubernetes does inventory. Selectors are how it does surgery.',
      body: [
        'A label is a key-value pair on any object. A selector is a query over labels. Services select pods, ReplicaSets select pods, NetworkPolicies select pods, and `kubectl get -l` selects anything. This is the taxonomy of the platform: `app`, `team`, `tier`, `environment`, `version`. Get it consistent and every query, policy, and dashboard becomes easier.',
        'The classic failure is a selector that almost matches. A Service with `app: checkout-api` and pods labeled `app: checkout-api-v2` has zero endpoints. Nothing crashes. No pod logs an error. Traffic just 502s at the edge. The fix is not to relabel pods blindly; it is to decide which side owns the contract and change the other side to match. Annotations are the other half: they carry non-identifying metadata like change cause and owner contact, and they are not selectable.'
      ],
      objectives: [
        'Read and apply labels consistently across a namespace',
        'Use label selectors to select exactly the pods you intend',
        'Distinguish labels from annotations and know which one selectors use'
      ],
      keyIdeas: [
        { title: 'Selectors are exact', body: 'A mismatch of one character yields zero results, not a fuzzy match. There is no "close enough" in a selector.' },
        { title: 'Annotations are not selectors', body: 'Annotations hold build IDs, owners, and change causes. They are metadata, not an index.' }
      ],
      artifact: {
        title: 'Label contract for the checkout namespace',
        language: 'yaml',
        code: `metadata:
  labels:
    app: checkout-web
    app.kubernetes.io/name: checkout-web
    app.kubernetes.io/part-of: vela-platform
    team: checkout
    tier: frontend
    environment: staging
  annotations:
    kubernetes.io/change-cause: "deploy v4.8.0"
    owner: "@checkout-oncall"`,
        caption: 'Six labels and two annotations. The labels answer "which pods?", the annotations answer "who changed this and why?"'
      }
    },
    lab: {
      brief: 'Audit the labels on the checkout namespace, add the team label if it is missing, and select the checkout API pods by label rather than by name.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'List namespaces with their labels.', command: 'kubectl get namespaces --show-labels' },
        { text: 'Ensure the checkout namespace carries a team label.', command: 'kubectl label namespace checkout team=checkout --overwrite' },
        { text: 'Select the checkout API pods by label.', command: 'kubectl get pods -n checkout -l app=checkout-api --show-labels' }
      ],
      checks: [
        { id: 'm5-l4-c1', label: 'Apply the team label to the namespace', type: 'command', pattern: 'kubectl label namespace checkout team=checkout' },
        { id: 'm5-l4-c2', label: 'Select pods by the app label', type: 'command', pattern: 'kubectl get pods -n checkout -l app=checkout-api' }
      ],
      hints: [
        '`--overwrite` is required if the label already exists with a different value.',
        'Namespace labels are often used by policy engines. They are not decorative.',
        'Selectors use labels only. An annotation will never make `-l` match.'
      ],
      solution: [
        'kubectl get namespaces --show-labels',
        'kubectl label namespace checkout team=checkout --overwrite',
        'kubectl get pods -n checkout -l app=checkout-api --show-labels'
      ],
      debrief: 'You made the namespace queryable and selected pods without naming one. That is how every controller, policy, and dashboard works underneath. When a Service has no endpoints, the selector is the first field to read.'
    },
    quiz: {
      question: 'A Service selector is `app: checkout-api`, but the pods are labeled `app: checkout-api-v2`. What is the result?',
      options: [
        'The Service matches the pods because the prefix is the same',
        'Kubernetes rewrites the selector automatically',
        'The pods are restarted with the correct label',
        'The Service has no endpoints and traffic fails at the proxy'
      ],
      answer: 3,
      explanation: 'Selectors are exact key-value matches. A one-character difference produces zero endpoints, and the proxy has nowhere to send traffic.'
    }
  },
  'm5-l5': {
    id: 'm5-l5',
    read: {
      lede: 'A Service is a stable name for a set of pods that are not stable at all.',
      body: [
        'A ClusterIP Service gets a virtual IP and a DNS name. It selects pods by label and maintains an Endpoints object containing the ready pod IPs and ports. kube-proxy programs the data path so traffic to the virtual IP is distributed to those endpoints. The pods can come and go; the Service name stays. That is the abstraction.',
        'The endpoints list is the truth serum. A Service can exist with zero endpoints, and DNS will still resolve it. The name is not the problem; the selection or readiness is. Check `kubectl get endpoints` before you debug DNS, and check readiness before you blame the Service. A pod that is Running but not Ready is deliberately excluded from the endpoint list, which is exactly what you want during a bad rollout.'
      ],
      objectives: [
        'Read a Service selector and its endpoint list',
        'Resolve a Service name from inside a pod',
        'Explain why a Service can resolve while having zero endpoints'
      ],
      keyIdeas: [
        { title: 'DNS resolves the Service, not the pods', body: 'A name lookup can succeed while the endpoint set is empty. Resolution and reachability are different checks.' },
        { title: 'Only ready pods get endpoints', body: 'Readiness gates traffic. A Running pod with a failing readiness probe is intentionally removed from the set.' }
      ],
      artifact: {
        title: 'Service and endpoint evidence',
        language: 'bash',
        code: `kubectl get svc checkout-api -n checkout
kubectl get endpoints checkout-api -n checkout
kubectl get pods -n checkout -l app=checkout-api
kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local
kubectl exec -n checkout deploy/checkout-web -- curl -s http://checkout-api.checkout:8080/healthz
kubectl get pods -n checkout -l app=checkout-api -o wide`,
        caption: 'Four commands separate a DNS problem from a selector problem from a readiness problem.'
      }
    },
    lab: {
      brief: 'Inspect the checkout Service, its endpoints, and the pods behind it, then resolve the Service name from a client pod.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the Service selector, ports, and cluster IP.', command: 'kubectl get svc checkout-api -n checkout' },
        { text: 'Read the endpoint set.', command: 'kubectl get endpoints checkout-api -n checkout' },
        { text: 'Resolve the fully qualified Service name from a pod.', command: 'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local' }
      ],
      checks: [
        { id: 'm5-l5-c1', label: 'Inspect the Service endpoints', type: 'command', pattern: 'kubectl get endpoints checkout-api' },
        { id: 'm5-l5-c2', label: 'Resolve the Service DNS name from a pod', type: 'command', pattern: 'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api' }
      ],
      hints: [
        'The endpoints object is named after the Service. You do not need a separate manifest to read it.',
        'The FQDN is `service.namespace.svc.cluster.local`. Short names rely on the search path.',
        'If the endpoint list is empty, look at pod readiness and the selector, in that order.'
      ],
      solution: [
        'kubectl get svc checkout-api -n checkout',
        'kubectl get endpoints checkout-api -n checkout',
        'kubectl get pods -n checkout -l app=checkout-api',
        'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local'
      ],
      debrief: 'The Service is a name plus a selector plus a readiness filter. You checked all three without touching a manifest. In Module 8 we break the selector and make you find the 502.'
    },
    quiz: {
      question: 'DNS resolves a Service name, but connections to it fail and the endpoints list is empty. What is the likely cause?',
      options: [
        'The Service cluster IP is missing',
        'The client has no default route',
        'The selector matches no ready pods',
        'CoreDNS is down'
      ],
      answer: 2,
      explanation: 'Resolution works because the Service exists. With no endpoints, there is nowhere to forward traffic, which points at selector matching or pod readiness.'
    }
  },
  'm5-l6': {
    id: 'm5-l6',
    read: {
      lede: 'Events are the cluster telling you what it tried. Conditions are its current verdict.',
      body: [
        'A condition is a durable statement about an object: Ready True, Progressing True, Available False. An event is a timestamped message about something that happened: Scheduled, Pulled, BackOff, FailedMount. Conditions tell you the state; events tell you the story that led there. You need both, and you should read them before you read the application logs, because the cluster may have failed before the app ever ran.',
        'The trap is treating a status string as a diagnosis. `CrashLoopBackOff` is a symptom, not a cause. `Pending` does not say why. `ImagePullBackOff` does not say whether the tag, the registry, or the credentials are wrong. The events and conditions contain the specific reason, and `kubectl describe` conveniently puts them at the bottom. Read the last ten lines first, then the spec.'
      ],
      objectives: [
        'Read events in time order and identify the failing subsystem',
        'Distinguish a condition (state) from an event (transition)',
        'Use describe output to move from symptom to specific reason'
      ],
      keyIdeas: [
        { title: 'Status is a summary, not a root cause', body: 'The reason string and event message carry the detail. The status label only tells you where to look.' },
        { title: 'Events expire', body: 'The API server keeps events for a limited window. Capture them during the incident; they may be gone by the review.' }
      ],
      artifact: {
        title: 'Event excerpt from a bad rollout',
        language: 'text',
        code: `LAST SEEN   TYPE      REASON              OBJECT                       MESSAGE
2m          Warning   FailedScheduling    pod/checkout-api-7d9f-...   0/4 nodes available: insufficient cpu
90s         Normal    Scheduled           pod/checkout-api-7d9f-...   assigned to ip-10-24-19-10
88s         Normal    Pulled              pod/checkout-api-7d9f-...   image already present
87s         Normal    Created             pod/checkout-api-7d9f-...   created container
86s         Warning   Unhealthy           pod/checkout-api-7d9f-...   readiness probe failed: connection refused`,
        caption: 'Chronology is the diagnosis. The pod scheduled, started, then failed readiness. That is not a capacity problem anymore.'
      }
    },
    lab: {
      brief: 'Read the checkout events in time order, then describe the checkout API Deployment and pods to connect the current status with the event trail.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'List events in the namespace, oldest to newest.', command: 'kubectl get events -n checkout --sort-by=.lastTimestamp' },
        { text: 'Describe the checkout API Deployment and its conditions.', command: 'kubectl describe deployment checkout-api -n checkout' },
        { text: 'List pods with node placement to correlate the events.', command: 'kubectl get pods -n checkout -o wide' }
      ],
      checks: [
        { id: 'm5-l6-c1', label: 'Read namespace events sorted by time', type: 'command', pattern: 'kubectl get events -n checkout.*--sort-by' },
        { id: 'm5-l6-c2', label: 'Describe the checkout API Deployment', type: 'command', pattern: 'kubectl describe deployment checkout-api' }
      ],
      hints: [
        'The newest events are usually at the bottom with this sort. Read the whole sequence.',
        'Conditions are near the top of describe output; events are at the bottom.',
        'Do not stop at `CrashLoopBackOff`. Find the first warning that explains it.'
      ],
      solution: [
        'kubectl get events -n checkout --sort-by=.lastTimestamp',
        'kubectl describe deployment checkout-api -n checkout',
        'kubectl get pods -n checkout -o wide'
      ],
      debrief: 'You built a timeline before a theory. That order is the whole skill. Most operators jump to the status label and start changing things; the event trail usually names the failing subsystem in the first three lines.'
    },
    quiz: {
      question: 'A pod shows `Pending`. Which evidence best explains why?',
      options: [
        'The container image digest',
        'A FailedScheduling event with the scheduler reason',
        'The Deployment revision history',
        'The Service endpoint list'
      ],
      answer: 1,
      explanation: 'Pending means the scheduler could not place the pod. The FailedScheduling event names the constraint: insufficient CPU, taint, affinity, or volume.'
    }
  },
  'm6-l1': {
    id: 'm6-l1',
    read: {
      lede: 'A request is a promise to the scheduler. A limit is a threat from the kernel.',
      body: [
        'Requests are used for scheduling: the scheduler finds a node with enough unreserved CPU and memory. Limits are enforced at runtime: the kernel throttles CPU and kills the container when memory exceeds the limit. Requests too low cause noisy neighbours and eviction risk. Limits too low cause OOMKills and throttling. The gap between them is where most performance incidents live.',
        'QoS class falls out of the numbers. If every container sets requests equal to limits for CPU and memory, the pod is Guaranteed. If some requests are set, it is Burstable. If none are set, it is BestEffort, which is the first thing evicted under pressure. You rarely choose the class directly; you choose the numbers and the class follows. That is why "why is this pod always the first killed?" starts with a YAML read, not a murder mystery.'
      ],
      objectives: [
        'Read requests, limits, and the resulting QoS class',
        'Explain the different failure modes of low requests versus low limits',
        'Decide when to raise a limit and when to fix a leak'
      ],
      keyIdeas: [
        { title: 'Requests schedule, limits enforce', body: 'The scheduler uses requests. The kernel uses limits. Confusing them produces bad capacity plans.' },
        { title: 'QoS is derived', body: 'Guaranteed, Burstable, and BestEffort come from the resource numbers. You influence the class by setting them.' }
      ],
      artifact: {
        title: 'Resource and QoS comparison',
        language: 'yaml',
        code: `resources:
  requests:
    cpu: 300m
    memory: 384Mi
  limits:
    cpu: 800m
    memory: 768Mi
# requests < limits for both -> Burstable
# requests == limits for both -> Guaranteed
# no requests or limits -> BestEffort`,
        caption: 'Same workload, three very different eviction outcomes. The numbers are the policy.'
      }
    },
    lab: {
      brief: 'Inspect the payment gateway resources in staging, determine its QoS class, and compare its requested CPU with what it is actually using.',
      context: { clusterId: 'staging-usw2', namespace: 'payments' },
      steps: [
        { text: 'Read the pod resource spec as JSON.', command: 'kubectl get pods -n payments -l app=payment-gateway -o json' },
        { text: 'Describe the Deployment to see requests and limits.', command: 'kubectl describe deployment payment-gateway -n payments' },
        { text: 'Compare requested resources with current usage.', command: 'kubectl top pods -n payments' }
      ],
      checks: [
        { id: 'm6-l1-c1', label: 'Read the pod resource spec', type: 'command', pattern: 'kubectl get pods -n payments -l app=payment-gateway -o json' },
        { id: 'm6-l1-c2', label: 'Compare current pod usage', type: 'command', pattern: 'kubectl top pods -n payments' }
      ],
      hints: [
        'Requests and limits are per container, not per pod.',
        'If requests equal limits for CPU and memory on every container, the pod is Guaranteed.',
        '`kubectl top` shows usage; it does not show the limit. You need both.'
      ],
      solution: [
        'kubectl get pods -n payments -l app=payment-gateway -o json',
        'kubectl describe deployment payment-gateway -n payments',
        'kubectl top pods -n payments'
      ],
      debrief: 'You read the contract and the actual usage together. That comparison is the beginning of every rightsizing conversation. Next we make a pending pod schedulable by changing the request, not by adding nodes.'
    },
    quiz: {
      question: 'A pod has no requests or limits set. What QoS class does it get, and why does it matter?',
      options: [
        'Guaranteed, and it is protected from eviction',
        'Burstable, and it gets a dedicated CPU',
        'It is rejected by the scheduler',
        'BestEffort, and it is evicted first under node pressure'
      ],
      answer: 3,
      explanation: 'No resource numbers means BestEffort. Under memory pressure the kubelet evicts these pods first because they made no reservation.'
    }
  },
  'm6-l2': {
    id: 'm6-l2',
    read: {
      lede: 'The scheduler is not being difficult. It is following the rules you gave it.',
      body: [
        'A pod goes Pending when no node satisfies every constraint: CPU and memory requests, node selectors, affinity, taints and tolerations, volume topology, and pod count. The scheduler records the reason in a FailedScheduling event. Most production Pending incidents are requests that exceed allocatable capacity, often because a limit was copied into a request or a replica count grew without a capacity review.',
        'The fix depends on the constraint. If requests are too high, lower them to measured usage and add headroom. If the node pool is genuinely full, add capacity or reduce replicas. If a taint is the issue, add a toleration only when the workload belongs there. Adding nodes is the most expensive answer and should be the last, not the first. Read the event, name the constraint, then choose the cheapest correct fix.'
      ],
      objectives: [
        'Read a FailedScheduling event and name the blocking constraint',
        'Compare pod requests with node allocatable capacity',
        'Fix a Pending workload by correcting requests rather than adding nodes'
      ],
      keyIdeas: [
        { title: 'Pending is a scheduling verdict', body: 'The pod is valid and accepted. No node satisfies the constraints. The event names which constraint failed.' },
        { title: 'Remove the constraint, not the symptom', body: 'Lowering a request without measuring is how you trade a Pending pod for an OOM or a noisy neighbour.' }
      ],
      artifact: {
        title: 'Pending diagnosis note',
        language: 'text',
        code: `pod: payment-gateway-...
status: Pending
event: FailedScheduling
reason: 0/6 nodes available: 3 insufficient cpu, 3 node(s) had untolerated taint
requests: cpu=300m memory=384Mi
node allocatable: 15.5 cpu, 62Gi memory
other pods on node: 9
conclusion: request fits per-node in isolation, but the pool is
  fragmented; lower request to measured p95 plus headroom`,
        caption: 'The event plus the node picture turns "add nodes" into a specific, cheaper decision.'
      }
    },
    lab: {
      brief: 'Payment gateway pods are Pending in prod-euw1 because their CPU request exceeds what the pool can place. Read the event, then lower the request to a sane value and prove the workload becomes ready.',
      context: { clusterId: 'prod-euw1', namespace: 'payments' },
      steps: [
        { text: 'Describe the Deployment and find the scheduling event.', command: 'kubectl describe deployment payment-gateway -n payments' },
        { text: 'Read the namespace events for the scheduler reason.', command: 'kubectl get events -n payments --sort-by=.lastTimestamp' },
        { text: 'Lower the CPU and memory requests to a measured value.', command: 'kubectl set resources deployment/payment-gateway -n payments --requests=cpu=200m,memory=256Mi' }
      ],
      checks: [
        { id: 'm6-l2-c1', label: 'Lower the payment gateway requests', type: 'command', pattern: 'kubectl set resources deployment/payment-gateway.*--requests' },
        { id: 'm6-l2-c2', label: 'Payment gateway is fully ready in prod-euw1', type: 'state', predicate: 'workload-ready', workload: 'payment-gateway', clusterId: 'prod-euw1' }
      ],
      hints: [
        'The event says insufficient CPU. That is a scheduling constraint, not an app failure.',
        'Use measured usage, not a guess. 200m and 256Mi are reasonable for this service.',
        'After the change, the ReplicaSet creates new pods and the old Pending ones are replaced.'
      ],
      solution: [
        'kubectl describe deployment payment-gateway -n payments',
        'kubectl get events -n payments --sort-by=.lastTimestamp',
        'kubectl set resources deployment/payment-gateway -n payments --requests=cpu=200m,memory=256Mi',
        'kubectl get pods -n payments -o wide'
      ],
      debrief: 'The cluster was doing its job; the request was a lie about what the app needs. You fixed the lie instead of buying more nodes. Watch the new pods for OOM or throttling after the change, because a lower request is a smaller reservation, not free capacity.'
    },
    quiz: {
      question: 'A pod is Pending with `0/6 nodes available: insufficient cpu`. What is the best first fix?',
      options: [
        'Compare requests with measured usage, then right-size or add capacity deliberately',
        'Delete the pod and let it reschedule',
        'Increase the memory limit',
        'Remove the readiness probe'
      ],
      answer: 0,
      explanation: 'The scheduler needs a node with enough unreserved CPU. Deleting the pod recreates the same request; the choice is right-size, reduce replicas, or add capacity.'
    }
  },
  'm6-l3': {
    id: 'm6-l3',
    read: {
      lede: 'NotReady is a node condition, but the cause is often a kubelet or runtime detail.',
      body: [
        'The kubelet posts node status on a heartbeat. If the API server stops hearing from it, the node is marked NotReady after a grace period. The cause can be the kubelet process, the container runtime, disk pressure, a network partition, or the node being genuinely down. Pods on the node are not immediately killed; the control plane waits, then eviction and rescheduling begin according to tolerations and pod disruption budgets.',
        'The node condition set is the first read: Ready, MemoryPressure, DiskPressure, PIDPressure, NetworkUnavailable. Then the kubelet and runtime logs. `kubectl describe node` shows conditions, capacity, allocated resources, taints, and recent events. A NotReady node with disk pressure is a very different incident from a NotReady node whose kubelet cannot reach the API server. Do not drain a node until you know whether it is sick or merely unreachable.'
      ],
      objectives: [
        'Read node conditions and distinguish NotReady causes',
        'Check kubelet health and node pressure before draining',
        'Explain what happens to pods when a node goes NotReady'
      ],
      keyIdeas: [
        { title: 'Heartbeat first', body: 'NotReady often means the control plane lost contact. The node may still be running workloads.' },
        { title: 'Pressure changes the response', body: 'Disk or memory pressure calls for eviction and cleanup. An unreachable kubelet calls for network and runtime checks first.' }
      ],
      artifact: {
        title: 'Node condition readout',
        language: 'yaml',
        code: `conditions:
  - type: Ready
    status: "False"
    reason: KubeletNotReady
    message: "kubelet stopped posting node status"
  - type: MemoryPressure
    status: "False"
  - type: DiskPressure
    status: "True"
    reason: KubeletDiskPressure
  - type: PIDPressure
    status: "False"`,
        caption: 'Two conditions, two different incidents. Disk pressure explains eviction; the Ready condition explains why the node left the pool.'
      }
    },
    lab: {
      brief: 'A node in prod-apse1 is NotReady. Read the node conditions, the kubelet log, and the pod placement before you decide whether to drain or repair.',
      context: { clusterId: 'prod-apse1', namespace: 'payments' },
      steps: [
        { text: 'List nodes and identify the NotReady one.', command: 'kubectl get nodes' },
        { text: 'Read the node conditions and pressure flags.', command: 'kubectl get nodes -o yaml' },
        { text: 'Check the kubelet log for the last failure.', command: 'journalctl -u kubelet --no-pager | tail -40' }
      ],
      checks: [
        { id: 'm6-l3-c1', label: 'Identify the NotReady node', type: 'command', pattern: 'kubectl get nodes' },
        { id: 'm6-l3-c2', label: 'Read the kubelet log', type: 'command', pattern: 'journalctl -u kubelet' }
      ],
      hints: [
        'Conditions are in the node YAML. Do not rely on the one-word status.',
        '`journalctl -u kubelet` shows the control-plane side of the node story.',
        'Check whether the node is disk-pressured before you assume a network partition.'
      ],
      solution: [
        'kubectl get nodes',
        'kubectl get nodes -o yaml',
        'journalctl -u kubelet --no-pager | tail -40',
        'kubectl get pods -n payments -o wide'
      ],
      debrief: 'You separated the node condition from the workload symptom. A NotReady node is an infrastructure fact; the pods on it are a consequence. The next lesson adds quotas and disruption budgets so a drain does not become an outage by accident.'
    },
    quiz: {
      question: 'A node is NotReady but its pods are still serving traffic. What is the most likely explanation?',
      options: [
        'The node was drained without eviction',
        'The control plane lost contact, but the kubelet and containers are still running',
        'The pods were automatically moved to another node',
        'The Service stopped routing to that node'
      ],
      answer: 1,
      explanation: 'NotReady is a control-plane view based on heartbeats. The node can keep running workloads until eviction or a real process failure occurs.'
    }
  },
  'm6-l4': {
    id: 'm6-l4',
    read: {
      lede: 'Quotas protect the cluster from a team. PDBs protect a service from you.',
      body: [
        'A ResourceQuota caps aggregate requests, limits, pod counts, or object counts in a namespace. A LimitRange supplies defaults and min/max bounds per container. Together they stop one team from consuming the whole cluster and stop a single pod from requesting 64 CPUs. Without them, a typo in a replica count can starve every other namespace on the node.',
        'A PodDisruptionBudget is a different tool. It limits voluntary disruptions, such as a drain or a node upgrade, by requiring a minimum available count or a maximum unavailable count. It does not protect against crashes, OOM kills, or a bad deploy. During a drain, the eviction API respects the PDB and can block indefinitely if the budget cannot be satisfied. That is the point: the drain waits instead of taking the service down.'
      ],
      objectives: [
        'Read namespace quota usage and identify which resource is exhausted',
        'Explain how a LimitRange changes a pod without a resources block',
        'Apply a PDB that keeps a service available during a drain'
      ],
      keyIdeas: [
        { title: 'Quota is aggregate, LimitRange is per-object', body: 'Quota stops a namespace from over-consuming. LimitRange stops one container from being absurd.' },
        { title: 'PDB only covers voluntary disruption', body: 'Crashes and bad deploys ignore it. It is a drain and upgrade guardrail, not a health check.' }
      ],
      artifact: {
        title: 'Payments PDB',
        language: 'yaml',
        code: `apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: payment-gateway-pdb
  namespace: payments
spec:
  minAvailable: 3
  selector:
    matchLabels:
      app: payment-gateway`,
        caption: 'With five replicas and minAvailable 3, a drain can evict two pods at a time. The third eviction waits.'
      }
    },
    lab: {
      brief: 'Inspect the payments quota, then add a disruption budget for the payment gateway so a node drain cannot take the service below three available pods.',
      context: { clusterId: 'staging-usw2', namespace: 'payments' },
      steps: [
        { text: 'Read the namespace quota and current usage.', command: 'kubectl describe namespace payments' },
        { text: 'Apply the payment gateway PDB.', command: 'kubectl apply -f /home/sre/labs/manifests/payment-gateway-pdb.yaml' },
        { text: 'Confirm the workload still has its ready replicas.', command: 'kubectl get pods -n payments -l app=payment-gateway' }
      ],
      checks: [
        { id: 'm6-l4-c1', label: 'Inspect the payments namespace quota', type: 'command', pattern: 'kubectl describe namespace payments' },
        { id: 'm6-l4-c2', label: 'Apply the payment gateway PDB', type: 'command', pattern: 'kubectl apply.*payment-gateway-pdb' }
      ],
      hints: [
        'Quota usage is shown as used/hard. Find the resource closest to its cap.',
        'PDB selectors use labels, same as Services. A typo means the PDB protects nothing.',
        '`ALLOWED DISRUPTIONS` is the number the drain actually cares about.'
      ],
      solution: [
        'kubectl describe namespace payments',
        'kubectl describe namespace payments',
        'kubectl apply -f /home/sre/labs/manifests/payment-gateway-pdb.yaml',
        'kubectl get pods -n payments -l app=payment-gateway'
      ],
      debrief: 'You added a guardrail that makes a future drain slower and safer. Quotas and PDBs are the difference between a platform team and a group of people sharing a cluster. The next lesson is the capacity math behind those guardrails.'
    },
    quiz: {
      question: 'A drain is stuck evicting a pod. Which object is most likely blocking it?',
      options: [
        'A missing readiness probe',
        'A container image pull secret',
        'A PodDisruptionBudget that cannot allow another disruption',
        'A ResourceQuota on the namespace'
      ],
      answer: 2,
      explanation: 'The eviction API respects PDBs. If the minimum available count is already at its limit, the drain waits until capacity recovers.'
    }
  },
  'm6-l5': {
    id: 'm6-l5',
    read: {
      lede: 'Headroom is the difference between a safe cluster and a lucky one.',
      body: [
        'Capacity planning starts with requests, not usage. The scheduler places pods based on requests, so a node can look idle in `kubectl top` while being fully committed. Compute the sum of requests against allocatable, then add headroom for failover: if one node or one zone disappears, the remaining capacity must still fit the workload. A cluster at 85 percent committed is not "fine because CPU is at 30 percent."',
        'Bin-packing makes this harder. Large pods fragment the node pool: two nodes with 4 CPUs free cannot host a pod that requests 6. Right-sizing improves packing, but it also reduces burst room. The honest planning output is a table: per-node requests, limits, current usage, and the headroom left after one node is lost. That table is what you bring to a budget conversation.'
      ],
      objectives: [
        'Compare requested capacity with allocatable capacity per node',
        'Calculate headroom after losing one node',
        'Explain why low CPU usage does not mean the cluster has room'
      ],
      keyIdeas: [
        { title: 'Requests are the real occupancy', body: 'The scheduler reserves requests. Usage can be low while the node is fully committed and unable to accept another pod.' },
        { title: 'Failover headroom is mandatory', body: 'Plan for the loss of a node or zone. Otherwise the first failure becomes a scheduling incident.' }
      ],
      artifact: {
        title: 'Capacity headroom worksheet',
        language: 'text',
        code: `node              alloc cpu  req cpu  alloc mem  req mem  pods
ip-10-24-17-8     15.5       11.2     62Gi       41Gi     14
ip-10-24-18-9     15.5       12.8     62Gi       47Gi     16
ip-10-24-19-10    15.5        9.4     62Gi       36Gi     11
ip-10-24-20-11    15.5       13.1     62Gi       49Gi     18

worst-case loss: one node
remaining cpu request capacity: 37.2 cores
current total requests: 46.5 cores
verdict: does not fit after one node loss`,
        caption: 'This worksheet is the argument. It shows the cluster is committed even if CPU usage looks comfortable.'
      }
    },
    lab: {
      brief: 'Audit staging capacity from the scheduler point of view: requested resources per node, actual usage, and pod density. Then answer whether the cluster survives losing one worker.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read node capacity, allocatable, and allocated requests.', command: `kubectl describe nodes | grep -A8 'Allocated resources'` },
        { text: 'Compare with actual usage.', command: 'kubectl top nodes' },
        { text: 'Read pod density and placement across nodes.', command: 'kubectl get pods -A -o wide' }
      ],
      checks: [
        { id: 'm6-l5-c1', label: 'Read allocated requests per node', type: 'command', pattern: 'kubectl describe nodes' },
        { id: 'm6-l5-c2', label: 'Compare node usage with requests', type: 'command', pattern: 'kubectl top nodes' }
      ],
      hints: [
        'Allocated resources is the scheduler view. `kubectl top` is the runtime view.',
        'Add the requests, not the usage. The scheduler does not care how idle the CPU is.',
        'For failover, remove one worker and see whether the remaining requests still fit.'
      ],
      solution: [
        `kubectl describe nodes | grep -A8 'Allocated resources'`,
        'kubectl top nodes',
        'kubectl get pods -A -o wide'
      ],
      debrief: 'You looked at the cluster the way the scheduler does. The number that matters is committed requests plus failover headroom, not average CPU. This worksheet is also the honest answer to "can we add another service?" without buying nodes.'
    },
    quiz: {
      question: 'Nodes show 25 percent CPU usage, but new pods stay Pending. What is the most likely reason?',
      options: [
        'Requests are near allocatable, so the scheduler has no unreserved capacity',
        'The nodes are NotReady',
        'The pods have no labels',
        'The Service has no endpoints'
      ],
      answer: 0,
      explanation: 'Usage and requests are different numbers. The scheduler reserves requests, so a node can be committed even when the CPU is mostly idle.'
    }
  },
  'm6-l6': {
    id: 'm6-l6',
    read: {
      lede: 'Draining a node is a controlled outage. Treat it like one.',
      body: [
        'Cordoning marks a node unschedulable so no new pods land there. Draining goes further: it evicts the existing pods, respecting PDBs, daemonsets, and local storage. The safe sequence is cordon, preview what will move, drain with the right flags, watch the workload, then uncordon when the node is healthy. If the PDB cannot allow an eviction, the drain waits. That is not a failure; it is the guardrail doing its job.',
        'The flags matter. `--ignore-daemonsets` is usually required because daemonsets are managed per node. `--delete-emptydir-data` is required when pods use emptyDir, and it is an explicit admission that the data will be lost. `--force` deletes pods not managed by a controller, which can create a real outage. Read the dry-run output before you type the word force.'
      ],
      objectives: [
        'Cordon a node and confirm it is unschedulable',
        'Drain a node with the correct flags while watching workload availability',
        'Uncordon the node and verify the scheduler can place pods again'
      ],
      keyIdeas: [
        { title: 'Cordon is reversible; drain is not free', body: 'Cordoning only stops scheduling. Draining moves live workloads and can lose emptyDir data.' },
        { title: 'PDBs turn a drain into a wait', body: 'If eviction would violate the budget, the drain blocks. Fix availability first, not the drain command.' }
      ],
      artifact: {
        title: 'Node drain runbook excerpt',
        language: 'bash',
        code: `kubectl get nodes
kubectl cordon ip-10-42-19-10.us-east-1.compute.internal
kubectl get pods -A -o wide | grep ip-10-42-19-10
kubectl drain ip-10-42-19-10.us-east-1.compute.internal \\
  --ignore-daemonsets --delete-emptydir-data
kubectl get pods -n checkout -o wide
kubectl uncordon ip-10-42-19-10.us-east-1.compute.internal`,
        caption: 'Cordon first so the node stops attracting new work while you inspect what is already there.'
      }
    },
    lab: {
      brief: 'Drain one worker in prod-use1 without taking checkout down. Cordon it, inspect the eviction set, drain it, confirm the workloads rescheduled, then uncordon it.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'List nodes and pick the worker to drain.', command: 'kubectl get nodes' },
        { text: 'Cordon the worker so it stops accepting new pods.', command: 'kubectl cordon ip-10-42-19-10.us-east-1.compute.internal' },
        { text: 'Drain it, then watch the checkout pods reschedule.', command: 'kubectl drain ip-10-42-19-10.us-east-1.compute.internal --ignore-daemonsets --delete-emptydir-data' }
      ],
      checks: [
        { id: 'm6-l6-c1', label: 'Cordon the worker node', type: 'command', pattern: 'kubectl cordon ip-10-42-19-10' },
        { id: 'm6-l6-c2', label: 'Drain the worker node with eviction flags', type: 'command', pattern: 'kubectl drain ip-10-42-19-10.*--ignore-daemonsets' }
      ],
      hints: [
        'Cordon before drain. It prevents a new pod from landing while you work.',
        'Daemonsets are expected on every node; ignoring them is normal for a worker drain.',
        'If the drain hangs, check the PDB and the current ready count before forcing anything.'
      ],
      solution: [
        'kubectl get nodes',
        'kubectl cordon ip-10-42-19-10.us-east-1.compute.internal',
        'kubectl drain ip-10-42-19-10.us-east-1.compute.internal --ignore-daemonsets --delete-emptydir-data',
        'kubectl get pods -n checkout -o wide',
        'kubectl uncordon ip-10-42-19-10.us-east-1.compute.internal'
      ],
      debrief: 'You moved live pods without a service outage, and you used the flags deliberately instead of reaching for force. The PDB is what made the drain safe rather than fast. Remember to uncordon; a node left cordoned is capacity you are paying for and not using.'
    },
    quiz: {
      question: 'A drain is stuck because of a PDB. What is the correct response?',
      options: [
        'Add `--force` and delete the pods',
        'Delete the PDB and continue',
        'Cordon the node again',
        'Restore enough availability to satisfy the budget, or reschedule the drain'
      ],
      answer: 3,
      explanation: 'The PDB is preventing an outage. Forcing or deleting the budget defeats the guardrail; fix availability or move the maintenance window.'
    }
  },
  'm7-l1': {
    id: 'm7-l1',
    read: {
      lede: 'Config in an image is a decision frozen at build time, usually the wrong one.',
      body: [
        'A ConfigMap holds non-secret key-value data. A Secret holds base64-encoded data with access controls, which is not encryption by default. You can inject either as environment variables or as mounted files. Env injection is convenient and static: the process reads it at start, so a change requires a restart. File mounts update in place eventually, but the app still has to reload them.',
        'The env-from-file trap is subtle. A missing key can become an empty string, and a typo in a key name can leave the app running with a default it never meant to use. Mounted files fail loudly if the mount is wrong; env vars fail quietly. Prefer explicit env entries for required config, validate at startup, and never bake secrets into the image. That last one is not a style preference.'
      ],
      objectives: [
        'Inject a ConfigMap value as an environment variable and verify it',
        'Explain when a config change requires a restart',
        'Avoid the silent empty-string failure of a missing env key'
      ],
      keyIdeas: [
        { title: 'Env is static, mounts can update', body: 'An env value is fixed for the process lifetime. A mounted file can change, but only if the app re-reads it.' },
        { title: 'Secrets are not automatically encrypted', body: 'Base64 is encoding. Encryption at rest and RBAC are separate controls you have to configure.' }
      ],
      artifact: {
        title: 'ConfigMap with an env reference',
        language: 'yaml',
        code: `apiVersion: v1
kind: ConfigMap
metadata:
  name: checkout-config
  namespace: checkout
data:
  LOG_LEVEL: info
  CHECKOUT_MODE: strict
---
env:
  - name: LOG_LEVEL
    valueFrom:
      configMapKeyRef: {name: checkout-config, key: LOG_LEVEL}`,
        caption: 'One missing key here turns into an empty env var, not a crash. Validate required config at startup.'
      }
    },
    lab: {
      brief: 'Apply the checkout ConfigMap, then change the runtime log level through the Deployment env. The check reads the workload spec, so leave the change in place.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Apply the ConfigMap to the checkout namespace.', command: 'kubectl apply -f /home/sre/labs/manifests/checkout-config.yaml' },
        { text: 'Set the runtime log level on checkout-web.', command: 'kubectl set env deployment/checkout-web -n checkout LOG_LEVEL=warn' },
        { text: 'Confirm the env value and the rollout status.', command: 'kubectl rollout status deployment/checkout-web -n checkout' }
      ],
      checks: [
        { id: 'm7-l1-c1', label: 'Set LOG_LEVEL=warn on checkout-web', type: 'command', pattern: 'kubectl set env deployment/checkout-web.*LOG_LEVEL=warn' },
        { id: 'm7-l1-c2', label: 'checkout-web reports LOG_LEVEL=warn', type: 'state', predicate: 'workload-env', workload: 'checkout-web', clusterId: 'staging-usw2', name: 'LOG_LEVEL', value: 'warn' }
      ],
      hints: [
        '`kubectl set env` edits the pod template, which triggers a rollout.',
        'Env changes need a new pod; existing pods keep their old environment.',
        'Check the state after the rollout, not just the command exit code.'
      ],
      solution: [
        'kubectl apply -f /home/sre/labs/manifests/checkout-config.yaml',
        'kubectl set env deployment/checkout-web -n checkout LOG_LEVEL=warn',
        'kubectl rollout status deployment/checkout-web -n checkout',
        'kubectl get deployment checkout-web -n checkout -o yaml'
      ],
      debrief: 'The ConfigMap is data; the env entry is a binding. Changing the binding triggered a rollout, which is how a config change becomes visible to a process that only reads env at start. Remember that a missing key would have produced an empty string, not an error.'
    },
    quiz: {
      question: 'You update a ConfigMap value that is consumed as an env var. Why does the pod not see it?',
      options: [
        'Kubernetes caches ConfigMaps for 24 hours',
        'The ConfigMap must be in the same namespace as the kubelet',
        'The env value is fixed at container start; the pod needs to be recreated',
        'ConfigMaps are immutable by default'
      ],
      answer: 2,
      explanation: 'Environment variables are read once at process start. ConfigMap updates do not rewrite a running process environment; a rollout or restart is required.'
    }
  },
  'm7-l2': {
    id: 'm7-l2',
    read: {
      lede: 'Three probes, three different questions. Using the wrong one kills healthy apps.',
      body: [
        'A liveness probe asks "is this process wedged?" and restarts the container when it fails. A readiness probe asks "should this pod receive traffic?" and removes it from the Service endpoints without restarting it. A startup probe asks "has it finished booting?" and suppresses the other two until it passes. Each has a distinct failure response, and mixing them up is how a slow-starting app gets killed forever.',
        'The failure thresholds matter as much as the path. A liveness probe with a two-second timeout and a three-second period will restart a JVM that pauses for GC. A readiness probe that checks a dependency makes the whole service look down when the dependency is down. Probe the thing that actually determines the answer, and keep the timeout realistic for the app.'
      ],
      objectives: [
        'Read probe paths, ports, delays, and thresholds from a Deployment',
        'Match each probe type to the failure response it causes',
        'Test the probe target by hand from inside the container'
      ],
      keyIdeas: [
        { title: 'Liveness restarts, readiness removes', body: 'A failing liveness probe triggers a restart. A failing readiness probe removes the pod from endpoints.' },
        { title: 'Startup protects slow boots', body: 'Startup probes stop liveness from killing an app that is simply not ready yet.' }
      ],
      artifact: {
        title: 'Probe configuration for checkout-api',
        language: 'yaml',
        code: `livenessProbe:
  httpGet: {path: /healthz, port: 8080}
  initialDelaySeconds: 15
  periodSeconds: 10
  timeoutSeconds: 2
  failureThreshold: 3
readinessProbe:
  httpGet: {path: /healthz, port: 8080}
  initialDelaySeconds: 5
  periodSeconds: 5
startupProbe:
  httpGet: {path: /healthz, port: 8080}
  failureThreshold: 30`,
        caption: 'Four numbers per probe, and every one of them changes the failure mode. Copying this block without reading it is how probes become outages.'
      }
    },
    lab: {
      brief: 'Inspect the checkout API probes, then call the probe endpoint by hand from a checkout pod. You are verifying that the target is reachable and answering, not just that the YAML exists.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Describe the Deployment and read all three probes.', command: 'kubectl describe deployment checkout-api -n checkout' },
        { text: 'Call the health endpoint from inside a checkout pod.', command: 'kubectl exec -n checkout deploy/checkout-web -- curl -s http://checkout-api.checkout:8080/healthz' },
        { text: 'Check recent events for probe failures.', command: 'kubectl get events -n checkout --sort-by=.lastTimestamp' }
      ],
      checks: [
        { id: 'm7-l2-c1', label: 'Read the probe configuration', type: 'command', pattern: 'kubectl describe deployment checkout-api' },
        { id: 'm7-l2-c2', label: 'Call the probe endpoint from a pod', type: 'command', pattern: 'curl -s http://checkout-api.checkout:8080/healthz' }
      ],
      hints: [
        'Read the probe path and port, then use the same path in curl.',
        'A 200 from curl proves reachability, not that the probe timeout is generous enough.',
        'Unhealthy events tell you whether the kubelet or your curl is the one failing.'
      ],
      solution: [
        'kubectl describe deployment checkout-api -n checkout',
        'kubectl exec -n checkout deploy/checkout-web -- curl -s http://checkout-api.checkout:8080/healthz',
        'kubectl get events -n checkout --sort-by=.lastTimestamp'
      ],
      debrief: 'The probe is a contract between the kubelet and the app. You verified the target by hand, which is the fastest way to separate an app problem from a probe configuration problem. If the endpoint returns 200 but pods restart, the timeout or threshold is the suspect.'
    },
    quiz: {
      question: 'A healthy but slow-starting app is restarted in a loop before it finishes booting. Which probe change fixes it?',
      options: [
        'Increase the memory limit',
        'Add a startup probe with a generous failure threshold',
        'Lower the liveness initial delay to zero',
        'Remove the readiness probe'
      ],
      answer: 1,
      explanation: 'A startup probe suppresses liveness until the app has had time to boot. Lengthening liveness alone is a race; startup makes the intent explicit.'
    }
  },
  'm7-l3': {
    id: 'm7-l3',
    read: {
      lede: 'A restart loop is a timeline, not a status. Build the timeline.',
      body: [
        'For each container you want five facts: current state, last terminated state, exit code, restart count, and the time between restarts. `kubectl describe` gives you all five, and `kubectl logs --previous` gives you the last words of the container that died. `crictl inspect` goes lower when you need the runtime view. Together they distinguish an app crash from an OOM kill from a probe-induced restart.',
        'The backoff is intentional. Kubernetes doubles the wait between restarts up to a cap, so a CrashLoopBackOff pod is mostly not running. That is why logs can look stale and why a fix does not always take effect immediately. If the app crashes in under a second, look at config and entrypoint. If it runs for minutes and then dies, look at memory, dependencies, and probes.'
      ],
      objectives: [
        'Extract current and previous container state from a crashlooping pod',
        'Read the exit code and restart count as one timeline',
        'Decide whether the failure is startup, runtime, or probe-induced'
      ],
      keyIdeas: [
        { title: '--previous is the crash scene', body: 'The current container may be waiting to restart. Previous logs are the ones that explain why it died.' },
        { title: 'Backoff hides frequency', body: 'A restart count of six over ten minutes is not six crashes per minute. Read the timestamps.' }
      ],
      artifact: {
        title: 'Container health timeline',
        language: 'text',
        code: `02:01:10  Started   checkout-api v2.14.1
02:01:11  Error     config validation failed: unknown mode "production-ish"
02:01:11  Exited    code 1
02:01:15  Started   retry 1
02:01:16  Exited    code 1
02:01:31  Started   retry 2 (backoff 15s)
02:01:32  Exited    code 1
02:02:03  Waiting   CrashLoopBackOff (backoff 30s)`,
        caption: 'This is the shape of nearly every CrashLoopBackOff. The app is not unstable; it is consistently rejecting an input.'
      }
    },
    lab: {
      brief: 'The staging checkout API is crashlooping. Read the current state, the previous container logs, and the restart history, then name the failing input.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'List the checkout pods and their restart counts.', command: 'kubectl get pods -n checkout' },
        { text: 'Read the previous container logs for the crash.', command: 'kubectl logs -n checkout -l app=checkout-api --previous --tail=40' },
        { text: 'Read the pod status and container state as YAML.', command: 'kubectl get pods -n checkout -l app=checkout-api -o yaml' }
      ],
      checks: [
        { id: 'm7-l3-c1', label: 'Read the previous container logs', type: 'command', pattern: 'kubectl logs -n checkout -l app=checkout-api --previous' },
        { id: 'm7-l3-c2', label: 'Read the crashlooping pod status', type: 'command', pattern: 'kubectl get pods -n checkout -l app=checkout-api -o yaml' }
      ],
      hints: [
        'Current logs may be empty if the container is waiting to restart. Use `--previous`.',
        'The last log line usually names the invalid value. Do not stop at the exit code.',
        'Restart count plus last state gives you the backoff shape.'
      ],
      solution: [
        'kubectl get pods -n checkout',
        'kubectl logs -n checkout -l app=checkout-api --previous --tail=40',
        'kubectl get pods -n checkout -l app=checkout-api -o yaml'
      ],
      debrief: 'You built a timeline and found a config rejection, not an unstable process. The exit code is 1 because the app chose to exit. The fix is to correct the env value, which is exactly the next lab in the incident track.'
    },
    quiz: {
      question: 'A pod has restarted six times, but `kubectl logs` shows only a normal startup line. Where do you look?',
      options: [
        'The Service endpoint list',
        'The node kubelet version',
        'The image pull secret',
        '`kubectl logs --previous` for the container that crashed'
      ],
      answer: 3,
      explanation: 'The current container may be the one that just started. Previous logs hold the crash output from the prior instance.'
    }
  },
  'm7-l4': {
    id: 'm7-l4',
    read: {
      lede: 'OOMKilled is a verdict, not a leak diagnosis. The kernel killed the process for exceeding its memory limit.',
      body: [
        'Memory limits are enforced by the kernel cgroup. When a container allocates beyond its limit, the kernel kills a process in that cgroup, and the container exits with 137 and an OOMKilled reason. The limit may be too low, the app may have a leak, or the traffic may have grown. Those are three different fixes and only one of them is "raise the limit."',
        'Look at the trend before the kill. If memory climbs steadily across hours, it is a leak or an unbounded cache. If it jumps under load, it is concurrency or a large request. If it is always just above the limit, the limit is wrong. Raising the limit without understanding the trend buys time and moves the failure to the node, where it affects neighbours. Set a realistic limit, add an alert on working-set growth, and fix the leak if there is one.'
      ],
      objectives: [
        'Confirm an OOM kill from pod state and exit code',
        'Distinguish a low limit from a leak or a load spike',
        'Raise a memory limit deliberately and note the node-level risk'
      ],
      keyIdeas: [
        { title: '137 plus OOMKilled is the signature', body: 'The kernel killed the process for exceeding the cgroup limit. The app did not choose to exit.' },
        { title: 'A limit is also a neighbour policy', body: 'Raising it can push the node into memory pressure and evict other pods. Capacity is shared.' }
      ],
      artifact: {
        title: 'OOM triage note',
        language: 'text',
        code: `workload: payment-gateway
cluster: prod-apse1
last state: terminated, reason OOMKilled, exit code 137
limit: 768Mi
working set before kill: 761Mi and rising over 40m
traffic: normal
hypothesis: unbounded retry buffer under slow dependency
action now: raise limit to 1Gi, add memory alert at 85%
action next: cap retry buffer, load test the dependency path`,
        caption: 'The limit change is the stopgap. The trend is the actual finding.'
      }
    },
    lab: {
      brief: 'A postmortem from prod-apse1 says 768Mi is too tight for payment-gateway at peak. Read the current limit and usage, then raise it to 1Gi as a stopgap. The state check reads the limit.',
      context: { clusterId: 'prod-apse1', namespace: 'payments' },
      steps: [
        { text: 'Read current usage and restarts for the payment pods.', command: 'kubectl top pods -n payments' },
        { text: 'Describe the Deployment and read the current memory limit.', command: 'kubectl describe deployment payment-gateway -n payments' },
        { text: 'Raise the memory limit to 1Gi.', command: 'kubectl set resources deployment/payment-gateway -n payments --limits=memory=1Gi' }
      ],
      checks: [
        { id: 'm7-l4-c1', label: 'Raise the payment gateway memory limit', type: 'command', pattern: 'kubectl set resources deployment/payment-gateway.*--limits=memory=1Gi' },
        { id: 'm7-l4-c2', label: 'Payment gateway memory limit is at least 1Gi', type: 'state', predicate: 'workload-limits', workload: 'payment-gateway', clusterId: 'prod-apse1', minMemory: '1Gi' }
      ],
      hints: [
        '`kubectl top` shows usage; describe shows the limit. You need both to call it OOM.',
        'A limit increase is a deployment change and creates new pods.',
        'Do not raise it to 4Gi and walk away. That moves the risk to the node.'
      ],
      solution: [
        'kubectl top pods -n payments',
        'kubectl describe deployment payment-gateway -n payments',
        'kubectl set resources deployment/payment-gateway -n payments --limits=memory=1Gi',
        'kubectl get pods -n payments -o wide'
      ],
      debrief: 'You treated the limit as a stopgap, not a root-cause fix. The next step is the leak or the load path, and the cluster needs headroom for the larger limit. If the node cannot absorb it, the OOM becomes an eviction that hits other teams.'
    },
    quiz: {
      question: 'A container is OOMKilled at its limit every day around peak traffic. What is the best next step?',
      options: [
        'Profile memory under peak load and right-size the limit with headroom',
        'Set the limit to unlimited so it can never be killed',
        'Remove the memory request to free scheduling capacity',
        'Restart the pod more often'
      ],
      answer: 0,
      explanation: 'A repeatable peak-time kill is a capacity or allocation-shape problem. Unlimited memory just moves the failure to the node and its neighbours.'
    }
  },
  'm7-l5': {
    id: 'm7-l5',
    read: {
      lede: 'Shutdown is part of the request path. If you drop it, users see errors on every deploy.',
      body: [
        'When a pod is deleted, Kubernetes removes it from Service endpoints and sends SIGTERM to the container. The app has `terminationGracePeriodSeconds` to finish in-flight work and exit. If it ignores SIGTERM, it gets SIGKILL after the grace period. A preStop hook can add a delay or a drain call before the signal, which is useful when the endpoint removal has not propagated yet.',
        'The usual bug is a process that does not handle SIGTERM because it runs as PID 1 through a shell. The shell gets the signal and the app never sees it, so the container always waits the full grace period and then dies hard. Exec-form `CMD` fixes most of this. Test shutdown deliberately: delete one pod, watch the logs, and confirm the app finished the request rather than dying mid-flight.'
      ],
      objectives: [
        'Read termination grace period and preStop configuration',
        'Explain the race between endpoint removal and SIGTERM',
        'Verify graceful shutdown by deleting one pod and reading its logs'
      ],
      keyIdeas: [
        { title: 'Endpoint removal is not instant', body: 'kube-proxy and ingress need a moment to stop sending traffic. A preStop sleep covers that gap.' },
        { title: 'SIGTERM must reach the app', body: 'Shell-form entrypoints swallow signals. Exec-form gives the app PID 1 and a chance to drain.' }
      ],
      artifact: {
        title: 'Graceful shutdown block',
        language: 'yaml',
        code: `spec:
  terminationGracePeriodSeconds: 30
  containers:
    - name: checkout-web
      lifecycle:
        preStop:
          exec:
            command: ["sh", "-c", "sleep 5"]
      # app handles SIGTERM, stops accepting, drains, exits
      # exec-form CMD is what lets it receive the signal`,
        caption: 'Five seconds of preStop is not elegant, but it is often enough for the endpoint update to reach every proxy.'
      }
    },
    lab: {
      brief: 'Inspect the shutdown contract for checkout-web, then delete one pod by label and read its final logs. You are checking whether the app drains or dies mid-request.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the termination grace period and preStop hook.', command: 'kubectl get deployment checkout-web -n checkout -o yaml' },
        { text: 'Delete one checkout web pod by label.', command: 'kubectl delete pod -n checkout -l app=checkout-web' },
        { text: 'Watch the replacement pods and the old pod logs.', command: 'kubectl get pods -n checkout -l app=checkout-web' }
      ],
      checks: [
        { id: 'm7-l5-c1', label: 'Read the shutdown configuration', type: 'command', pattern: 'kubectl get deployment checkout-web -n checkout -o yaml' },
        { id: 'm7-l5-c2', label: 'Delete a checkout web pod by label', type: 'command', pattern: 'kubectl delete pod -n checkout -l app=checkout-web' }
      ],
      hints: [
        'A Deployment recreates the pod; that is expected. You are testing the shutdown path, not permanence.',
        'If the logs stop abruptly, the process got SIGKILL instead of draining.',
        'Compare the deletion timestamp with the last log line to see how much of the grace period was used.'
      ],
      solution: [
        'kubectl get deployment checkout-web -n checkout -o yaml',
        'kubectl delete pod -n checkout -l app=checkout-web',
        'kubectl get pods -n checkout -l app=checkout-web',
        'kubectl logs -n checkout -l app=checkout-web --tail=30'
      ],
      debrief: 'You exercised the shutdown path on purpose instead of discovering it during a deploy. The replacement pod is the easy part; the interesting evidence is whether the old process drained. If it did not, fix the signal handling before you tune the grace period.'
    },
    quiz: {
      question: 'Every deploy causes a burst of 502s even though new pods are healthy. What is the most likely cause?',
      options: [
        'The readiness probe path is wrong',
        'Old pods are terminated before endpoint removal propagates, or they do not drain',
        'The new pods have the wrong image tag',
        'The node is out of disk'
      ],
      answer: 1,
      explanation: 'Traffic can still arrive at a terminating pod for a short window. A preStop delay plus real SIGTERM handling drains in-flight requests instead of dropping them.'
    }
  },
  'm7-l6': {
    id: 'm7-l6',
    read: {
      lede: 'A probe that kills a healthy app is worse than no probe. It turns a good deploy into a loop.',
      body: [
        'The misleading symptom is a restart loop with healthy application logs and a passing manual curl. The app is fine; the probe is asking the wrong question or asking it too aggressively. Common causes: the path is wrong, the port is wrong, the timeout is shorter than a normal response, or the liveness probe checks a dependency that is allowed to be slow.',
        'The fix is a manifest change, not an app change. Read the probe, call the target by hand, compare the response time with the timeout, then patch the path or threshold. After the patch, watch the rollout and confirm the restarts stop. If the app genuinely takes 90 seconds to boot, use a startup probe rather than a huge liveness delay; it expresses the intent and protects the boot window explicitly.'
      ],
      objectives: [
        'Diagnose a probe failure that is not an application failure',
        'Correct a readiness or liveness path with a manifest change',
        'Confirm the fix by watching restarts and rollout status'
      ],
      keyIdeas: [
        { title: 'Verify the target by hand', body: 'A manual curl with the same path and port proves whether the app or the probe is wrong.' },
        { title: 'Fix the question, not the symptom', body: 'Disabling the probe hides the bug. Correct the path, port, timeout, or probe type.' }
      ],
      artifact: {
        title: 'Probe fix manifest excerpt',
        language: 'yaml',
        code: `readinessProbe:
  httpGet:
    path: /health
    port: 3000
  initialDelaySeconds: 5
  periodSeconds: 5
  timeoutSeconds: 3
  failureThreshold: 3
livenessProbe:
  httpGet:
    path: /health
    port: 3000
  initialDelaySeconds: 20
  periodSeconds: 10`,
        caption: 'The path matches what the app actually serves. The liveness delay is longer than the readiness delay because a restart is a bigger hammer.'
      }
    },
    lab: {
      brief: 'The checkout-web probe points at /readyz, which the app does not serve. Verify the real health endpoint, patch the readiness probe to /health, and watch the rollout.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Confirm the probe path currently configured.', command: 'kubectl describe deployment checkout-web -n checkout' },
        { text: 'Call the real health endpoint from a pod.', command: 'kubectl exec -n checkout deploy/checkout-web -- curl -s http://localhost:3000/health' },
        { text: 'Patch the readiness probe to the path the app actually serves.', command: `kubectl patch deployment/checkout-web -n checkout -p '{"spec":{"template":{"spec":{"containers":[{"name":"checkout-web","readinessProbe":{"httpGet":{"path":"/health"}}}]}}}}'` }
      ],
      checks: [
        { id: 'm7-l6-c1', label: 'Patch the readiness probe path', type: 'command', pattern: 'kubectl patch deployment/checkout-web.*readinessProbe' },
        { id: 'm7-l6-c2', label: 'Patch the readiness probe to /health', type: 'command', pattern: 'kubectl patch deployment/checkout-web.*readinessProbe.*/health' }
      ],
      hints: [
        'The app serves `/health`, not `/healthz` and not `/readyz`. Check before patching.',
        'A probe patch changes the pod template and triggers a new ReplicaSet.',
        'After the patch, watch the rollout. The restarts should stop, not just the command.'
      ],
      solution: [
        'kubectl describe deployment checkout-web -n checkout',
        'kubectl exec -n checkout deploy/checkout-web -- curl -s http://localhost:3000/health',
        `kubectl patch deployment/checkout-web -n checkout -p '{"spec":{"template":{"spec":{"containers":[{"name":"checkout-web","readinessProbe":{"httpGet":{"path":"/health"}}}]}}}}'`,
        'kubectl rollout status deployment/checkout-web -n checkout'
      ],
      debrief: 'The app was healthy the whole time. The manifest was asking the wrong question, and the kubelet did exactly what it was told. That is the recurring theme of this module and of Kubernetes generally: configuration is behavior, including the configuration that kills you.'
    },
    quiz: {
      question: 'Pods restart every 30 seconds, the app logs look healthy, and a manual request to the probe path returns 200 in 4 seconds. The probe timeout is 2 seconds. What do you change?',
      options: [
        'Increase the container memory limit',
        'Change the Service selector',
        'Increase the probe timeout and failure threshold to fit normal response time',
        'Remove the probe entirely'
      ],
      answer: 2,
      explanation: 'The app answers, but slower than the probe allows. The probe is misconfigured for the workload; disabling it hides the problem rather than aligning the contract.'
    }
  },
  'm8-l1': {
    id: 'm8-l1',
    read: {
      lede: 'ClusterIP, NodePort, and LoadBalancer answer different questions. Pick the one you can operate.',
      body: [
        'ClusterIP gives you a virtual IP reachable inside the cluster. NodePort opens a port on every node, which is useful for bare-metal and painful to secure. LoadBalancer asks the cloud provider for an external load balancer and usually builds on NodePort. Ingress sits above Services and routes by host and path. None of them is "better"; each adds a different failure surface and a different owner.',
        'Most internal services should be ClusterIP. NodePort exposes a port on every node whether you meant it or not, and the port range is global. LoadBalancer costs money per service and creates a cloud dependency. Ingress centralizes TLS and routing but becomes a shared dependency. The design question is who terminates TLS, who owns DNS, and what happens when the entry point fails.'
      ],
      objectives: [
        'Compare ClusterIP, NodePort, and LoadBalancer behavior',
        'Identify which Service type fronts a workload and why',
        'Choose the simplest Service type that satisfies the access requirement'
      ],
      keyIdeas: [
        { title: 'Every type is a different blast radius', body: 'NodePort opens every node. LoadBalancer adds a cloud resource. Ingress consolidates traffic behind one controller.' },
        { title: 'Start internal', body: 'If the caller is another pod, ClusterIP is the whole answer. Expose externally only when there is a real requirement.' }
      ],
      artifact: {
        title: 'Service type decision table',
        language: 'text',
        code: `caller                     type          notes
another pod in cluster     ClusterIP     default; DNS name
external TCP/UDP client    LoadBalancer  cloud LB, one per service
temporary debug access     port-forward  do not ship NodePort
HTTP host/path routing     Ingress       one controller, many hosts
on-prem, no LB             NodePort      plus your own proxy`,
        caption: 'The cheapest correct Service is usually ClusterIP. The expensive ones are decisions, not defaults.'
      }
    },
    lab: {
      brief: 'Inspect the Service types in use across the clusters and describe the checkout API Service. Then look at the ingress controller Service to see how the edge is exposed.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'List Services across all namespaces.', command: 'kubectl get svc -A' },
        { text: 'Describe the checkout API Service and its selector.', command: 'kubectl describe svc checkout-api -n checkout' },
        { text: 'Inspect the ingress controller Service type.', command: 'kubectl get svc -n ingress-nginx' }
      ],
      checks: [
        { id: 'm8-l1-c1', label: 'List Services across namespaces', type: 'command', pattern: 'kubectl get svc -A' },
        { id: 'm8-l1-c2', label: 'Describe the checkout API Service', type: 'command', pattern: 'kubectl describe svc checkout-api' }
      ],
      hints: [
        'The TYPE column is the first thing to read. It tells you where the traffic enters.',
        'NodePort values are cluster-wide. Two Services cannot share the same one.',
        'A LoadBalancer Service with a pending external IP is a cloud integration problem, not a pod problem.'
      ],
      solution: [
        'kubectl get svc -A',
        'kubectl describe svc checkout-api -n checkout',
        'kubectl get svc -n ingress-nginx'
      ],
      debrief: 'You mapped the entry points instead of guessing. Most teams need exactly one external entry path and a pile of ClusterIP Services behind it. The next lesson goes up one layer to ingress and the certificate that expires quietly.'
    },
    quiz: {
      question: 'An internal service needs to be reachable by another pod. Which Service type is the right default?',
      options: [
        'ClusterIP',
        'NodePort',
        'LoadBalancer',
        'ExternalName'
      ],
      answer: 0,
      explanation: 'ClusterIP is the internal virtual IP and DNS name. NodePort and LoadBalancer expose the service beyond the cluster, which adds surface area with no benefit for pod-to-pod traffic.'
    }
  },
  'm8-l2': {
    id: 'm8-l2',
    read: {
      lede: 'The edge is a service too, and it expires.',
      body: [
        'An Ingress maps host and path rules to Services. The ingress controller watches Ingress objects and configures its proxy. TLS is usually terminated at the controller using a Secret; cert-manager can issue and renew that Secret. When the certificate expires, the failure is abrupt: clients get TLS errors, the controller logs handshake failures, and every hostname on that certificate is affected at once.',
        'Certificate expiry is a monitoring problem before it is a debugging problem. Track `notAfter` and alert with enough lead time to renew and deploy. If you inherit a cluster without that alert, check the Secret expiry now. The fix is not to click "ignore" on the browser warning; it is to renew the certificate, verify the Secret, and confirm the controller picked it up.'
      ],
      objectives: [
        'Trace an Ingress host rule to its backend Service',
        'Locate the TLS Secret used by the ingress controller',
        'Recognize certificate expiry as a shared edge failure'
      ],
      keyIdeas: [
        { title: 'One certificate, many hostnames', body: 'A wildcard or SAN certificate expiring takes every host on it down together. Blast radius is in the SAN list.' },
        { title: 'Renewal is not deployment', body: 'A renewed Secret must be reloaded by the controller. Verify the served certificate, not just the object.' }
      ],
      artifact: {
        title: 'Ingress with TLS',
        language: 'yaml',
        code: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata: {name: checkout, namespace: checkout}
spec:
  tls:
    - hosts: [checkout.vela.example]
      secretName: checkout-tls
  rules:
    - host: checkout.vela.example
      http:
        paths:
          - path: /
            pathType: Prefix
            backend: {service: {name: checkout-web, port: {number: 3000}}}`,
        caption: 'The TLS Secret and the backend Service are both dependencies. A healthy pod does not help if either one is wrong.'
      }
    },
    lab: {
      brief: 'Apply the checkout Ingress, then inspect the ingress objects and the TLS Secret in the cert-manager namespace. You are checking both routing and the certificate dependency.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Apply the checkout Ingress manifest.', command: 'kubectl apply -f /home/sre/labs/manifests/checkout-ingress.yaml' },
        { text: 'List ingress objects and their hosts.', command: 'kubectl get ingress -A' },
        { text: 'Inspect the TLS Secret used by the edge.', command: 'kubectl get secrets -n cert-manager' }
      ],
      checks: [
        { id: 'm8-l2-c1', label: 'Apply the checkout Ingress', type: 'command', pattern: 'kubectl apply.*checkout-ingress' },
        { id: 'm8-l2-c2', label: 'List ingress objects across namespaces', type: 'command', pattern: 'kubectl get ingress -A' }
      ],
      hints: [
        'The Ingress is inert without a controller that implements its class.',
        'TLS secrets usually live where the controller expects them, not always in the app namespace.',
        'Check the certificate expiry, not just that the Secret exists.'
      ],
      solution: [
        'kubectl apply -f /home/sre/labs/manifests/checkout-ingress.yaml',
        'kubectl get ingress -A',
        'kubectl get secrets -n cert-manager',
        'kubectl describe ingress checkout -n checkout'
      ],
      debrief: 'You wired the edge rule and looked at the certificate source. The Ingress is the routing contract; the Secret is the trust contract. Expiry breaks the second one, and it breaks every host on the certificate at the same moment.'
    },
    quiz: {
      question: 'Every hostname served by one wildcard certificate starts failing TLS at the same time. What is the first hypothesis?',
      options: [
        'One backend pod crashed',
        'A Service selector changed in one namespace',
        'The node ran out of CPU',
        'The certificate expired or the Secret was replaced with an invalid one'
      ],
      answer: 3,
      explanation: 'A shared certificate is a shared dependency. Simultaneous TLS failure across hosts points at the certificate or the controller, not at individual backends.'
    }
  },
  'm8-l3': {
    id: 'm8-l3',
    read: {
      lede: 'DNS failures are boring, repetitive, and almost always one of four things.',
      body: [
        'CoreDNS runs as pods in kube-system and is reached through a Service. If those pods are unhealthy, every name lookup in the cluster fails. If a NetworkPolicy blocks UDP 53, lookups fail for the selected pods only. If the search path is wrong, short names resolve to the wrong namespace. If the Service name is wrong, you get NXDOMAIN and no amount of restarting the app helps.',
        `The debug sequence is stable: check CoreDNS pods, check the resolver config in the client pod, resolve the fully qualified name, then resolve the short name. If the FQDN works and the short name fails, the search path is the issue. If both fail, the resolver or the policy is. Do not restart CoreDNS first; it is shared, and a restart during an incident makes every client's lookup fail at once.`
      ],
      objectives: [
        'Check CoreDNS health before changing application config',
        'Resolve both fully qualified and short Service names from a pod',
        'Use the resolver config to explain a short-name failure'
      ],
      keyIdeas: [
        { title: 'CoreDNS is shared infrastructure', body: 'Restarting it affects every namespace. Diagnose with queries before you touch the pods.' },
        { title: 'FQDN versus short name', body: 'If the FQDN works, the service exists and DNS is reachable. The search path is the remaining suspect.' }
      ],
      artifact: {
        title: 'DNS debug ladder for Kubernetes',
        language: 'bash',
        code: `kubectl get pods -n kube-system -l k8s-app=kube-dns
kubectl get svc -n kube-system kube-dns
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=30
kubectl exec -n checkout deploy/checkout-web -- cat /etc/resolv.conf
kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local
kubectl exec -n checkout deploy/checkout-web -- dig checkout-api`,
        caption: 'FQDN first, short name second. The gap between the two answers localizes the bug.'
      }
    },
    lab: {
      brief: 'Check CoreDNS health, then resolve the checkout API by FQDN and by short name from a checkout pod. Read the resolver config to explain what you see.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'List the CoreDNS pods and their status.', command: 'kubectl get pods -n kube-system -l k8s-app=kube-dns' },
        { text: 'Read recent CoreDNS logs for errors.', command: 'kubectl logs -n kube-system -l k8s-app=kube-dns --tail=30' },
        { text: 'Resolve the FQDN and the short name from a client pod.', command: 'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local' }
      ],
      checks: [
        { id: 'm8-l3-c1', label: 'Check CoreDNS pod health', type: 'command', pattern: 'kubectl get pods -n kube-system.*kube-dns' },
        { id: 'm8-l3-c2', label: 'Resolve the fully qualified Service name', type: 'command', pattern: 'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api' }
      ],
      hints: [
        'CoreDNS pods are labeled `k8s-app=kube-dns` in most clusters.',
        'The resolver config shows the search path; read it before blaming the server.',
        'Use the FQDN first. It removes the search-path variable.'
      ],
      solution: [
        'kubectl get pods -n kube-system -l k8s-app=kube-dns',
        'kubectl logs -n kube-system -l k8s-app=kube-dns --tail=30',
        'kubectl exec -n checkout deploy/checkout-web -- cat /etc/resolv.conf',
        'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local'
      ],
      debrief: 'You checked the shared resolver before touching the app, then isolated the name form. That order protects every other namespace. The next lesson shows how a default-deny policy can break DNS without touching CoreDNS at all.'
    },
    quiz: {
      question: 'A pod resolves `svc.namespace.svc.cluster.local` but fails to resolve `svc`. What is the likely cause?',
      options: [
        'The Service has no endpoints',
        'The pod has no CPU limit',
        'The resolv.conf search path is missing or the client is in a different namespace',
        'CoreDNS is down'
      ],
      answer: 2,
      explanation: 'The FQDN working proves DNS is reachable and the Service exists. Short names depend on the search path, which is derived from the pod namespace and cluster domain.'
    }
  },
  'm8-l4': {
    id: 'm8-l4',
    read: {
      lede: 'Default deny is not a firewall you enable once. It is a posture you maintain.',
      body: [
        'A NetworkPolicy selects pods and declares allowed ingress and egress. Once a pod is selected for a direction, everything not explicitly allowed in that direction is denied. That is why a default-deny policy with no allows is an outage, and why the DNS allowance is not optional. Policies are additive: multiple policies union their allows.',
        'The safe rollout is staged. Start with deny-all in a staging namespace, add DNS, add the specific dependency, test, then repeat. In production, observe first, write the policy in audit mode if the CNI supports it, and keep a rollback ready. A policy that is correct but untested is just a future incident with good intentions. The lab gives you the break-and-restore drill in staging.'
      ],
      objectives: [
        'Apply a default-deny ingress and egress policy',
        'Restore DNS and dependency access with explicit allows',
        'Explain why a deny-all policy must be paired with a DNS allow'
      ],
      keyIdeas: [
        { title: 'Selected means default deny', body: 'The first policy covering a pod for a direction flips that direction to deny except for explicit allows.' },
        { title: 'Policies union', body: 'More policies can only add permissions, never subtract. Design the allow set, not the deny set.' }
      ],
      artifact: {
        title: 'Default deny with DNS and dependency allows',
        language: 'yaml',
        code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: checkout-default-deny, namespace: checkout}
spec: {podSelector: {}, policyTypes: [Ingress, Egress]}
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: {name: allow-dns, namespace: checkout}
spec: {podSelector: {}, policyTypes: [Egress],
  egress: [{to: [{namespaceSelector:
    {matchLabels: {kubernetes.io/metadata.name: kube-system}}}],
    ports: [{protocol: UDP, port: 53}]}]}`,
        caption: 'The empty podSelector means every pod in the namespace. The second policy is not optional; it is how names still resolve.'
      }
    },
    lab: {
      brief: 'Put the staging checkout namespace into default deny, then restore DNS with an explicit allow. Test name resolution between the two applies.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Apply the default-deny policy.', command: 'kubectl apply -f /home/sre/labs/manifests/checkout-default-deny.yaml' },
        { text: 'Confirm name resolution is broken while deny is active.', command: 'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local' },
        { text: 'Apply the DNS allowance and retest resolution.', command: 'kubectl apply -f /home/sre/labs/manifests/checkout-allow-dns.yaml' }
      ],
      checks: [
        { id: 'm8-l4-c1', label: 'Apply default deny to checkout', type: 'command', pattern: 'kubectl apply.*checkout-default-deny' },
        { id: 'm8-l4-c2', label: 'Apply the explicit DNS allowance', type: 'command', pattern: 'kubectl apply.*checkout-allow-dns' }
      ],
      hints: [
        'An empty podSelector selects every pod in the namespace.',
        'DNS is UDP 53 to kube-system. If you skip it, names stop resolving.',
        'After the allow, test a name lookup. The policy is only correct if the drill passes.'
      ],
      solution: [
        'kubectl apply -f /home/sre/labs/manifests/checkout-default-deny.yaml',
        'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local',
        'kubectl apply -f /home/sre/labs/manifests/checkout-allow-dns.yaml',
        'kubectl exec -n checkout deploy/checkout-web -- dig checkout-api.checkout.svc.cluster.local'
      ],
      debrief: 'You broke name resolution on purpose and then restored the minimum needed. That is the only way to trust a deny policy. The common failure is shipping deny-all and forgetting DNS, which makes every service look broken at once.'
    },
    quiz: {
      question: 'After applying a default-deny egress policy, a pod cannot resolve any Service name. What is missing?',
      options: [
        'A Service of type LoadBalancer',
        'An egress allow to kube-system on UDP 53 for DNS',
        'An ingress allow from the ingress controller',
        'A readiness probe on CoreDNS'
      ],
      answer: 1,
      explanation: 'Name resolution is egress traffic to the cluster DNS service. Deny-all without a DNS exception breaks every lookup before the app can connect anywhere.'
    }
  },
  'm8-l5': {
    id: 'm8-l5',
    read: {
      lede: 'Traffic shifting is a routing decision. A mesh adds control, latency, and a new way to fail.',
      body: [
        'Canary and blue-green are traffic patterns, not products. A canary sends a small share of traffic to the new version and measures before increasing. Blue-green runs two full environments and flips the Service or ingress from one to the other. Both need a way to identify versions (labels, selectors, weighted routing) and a rollback path that does not depend on rebuilding.',
        'A service mesh moves that routing into sidecars or node proxies, adds mTLS, retries, and telemetry, and introduces a control plane that must be healthy. It is a real architectural trade, not a free upgrade. If you only need a canary, a second Deployment plus weighted ingress may be enough. If you need consistent mTLS and per-request policy across many services, a mesh starts to pay for itself. Either way, verify the version distribution from the client side, not from the YAML.'
      ],
      objectives: [
        'Compare canary and blue-green traffic strategies',
        'Identify the routing object that controls version distribution',
        'State the operational cost a service mesh adds'
      ],
      keyIdeas: [
        { title: 'Strategy is a blast-radius choice', body: 'Canary limits exposure by percentage. Blue-green limits it by environment. Both need a tested rollback.' },
        { title: 'A mesh is infrastructure', body: 'Sidecars and a control plane add latency, resource cost, and new failure modes. Adopt it for a requirement, not a demo.' }
      ],
      artifact: {
        title: 'Canary traffic plan',
        language: 'text',
        code: `baseline: checkout-api v2.14.1 (stable, 100%)
candidate: checkout-api v2.15.0 (canary)
steps: 5% -> 25% -> 50% -> 100%
gate at each step:
  - 5xx rate <= baseline + 0.2%
  - p99 latency <= 350ms
  - no readiness failures for 10m
abort: route 100% to baseline, keep canary scaled for forensics
owner: @checkout-oncall`,
        caption: 'The gate is the strategy. Without a numeric abort condition, a canary is just a slower rollout.'
      }
    },
    lab: {
      brief: 'Inspect the current checkout Deployments and Services, then identify what would need to change to send only a fraction of traffic to a canary. Do not start a rollout in this lab.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'List the Deployments and their replicas.', command: 'kubectl get deployments -n checkout' },
        { text: 'List the Services and their selectors.', command: 'kubectl get svc -n checkout' },
        { text: 'Check whether a mesh control plane is present.', command: 'kubectl get pods -n platform-system' }
      ],
      checks: [
        { id: 'm8-l5-c1', label: 'List checkout Deployments', type: 'command', pattern: 'kubectl get deployments -n checkout' },
        { id: 'm8-l5-c2', label: 'List checkout Service selectors', type: 'command', pattern: 'kubectl get svc -n checkout' }
      ],
      hints: [
        'A canary needs a second workload with a distinct label, not a second container in the same pod.',
        'The Service selector decides which pods receive traffic. Weights need a proxy or mesh layer.',
        'Check the platform namespace for mesh or operator pods before assuming a feature exists.'
      ],
      solution: [
        'kubectl get deployments -n checkout',
        'kubectl get svc -n checkout',
        'kubectl get pods -n platform-system'
      ],
      debrief: 'You mapped what exists before inventing a strategy. Traffic shifting is easy to draw and hard to operate without a routing layer. The next lab gives you the most common routing failure in production: a Service with no endpoints.'
    },
    quiz: {
      question: 'What is the main operational cost of adding a service mesh for canary routing?',
      options: [
        'Kubernetes no longer supports Services',
        'Pods can no longer use readiness probes',
        'TLS must be terminated at the client',
        'A new control plane and per-pod proxies that add latency and failure modes'
      ],
      answer: 3,
      explanation: 'A mesh adds infrastructure and a new dependency on the request path. It can be worth it, but the cost is real and must be operated.'
    }
  },
  'm8-l6': {
    id: 'm8-l6',
    read: {
      lede: 'The Service has no endpoints. That is the whole incident; the 502 is just the messenger.',
      body: [
        'A selector mismatch is silent. The Service keeps its cluster IP and DNS name, the pods keep running, and the endpoints list quietly empties. The ingress controller tries to proxy to a Service with no backends and returns 502. The application logs are clean because no request ever reached the app. If you start by reading app logs, you will conclude the app is fine and stay confused.',
        'The repair is a selector change on one side or the other. Decide which side owns the contract: if the pods are the new version and the Service is stale, update the Service. If the pods were relabeled by mistake, fix the pods. Then confirm endpoints repopulate and traffic recovers. The check in this lab reads the Service selector and endpoint state, so the final state matters more than the command you typed.'
      ],
      objectives: [
        'Diagnose a 502 as a Service endpoint failure rather than an app failure',
        'Compare a Service selector with actual pod labels',
        'Repair the selector and verify endpoints repopulate'
      ],
      keyIdeas: [
        { title: 'No endpoints means no app traffic', body: 'The proxy has nowhere to send the request. App logs will be empty because the request never arrived.' },
        { title: 'One contract, one owner', body: 'Decide whether the Service or the pods own the label. Changing both at once hides the real mismatch.' }
      ],
      artifact: {
        title: 'Selector mismatch evidence',
        language: 'text',
        code: `service/checkout-api selector: app=checkout-api-v2
pod labels: app=checkout-api
endpoints/checkout-api: <none>
ingress: 502 Bad Gateway
app logs: no requests in the last 10m
conclusion: Service selector is stale
fix: patch selector to app=checkout-api
verify: endpoints repopulate, 502s stop`,
        caption: 'This is the ten-line version of an outage that often runs for an hour because everyone reads the app logs first.'
      }
    },
    lab: {
      brief: 'Reproduce the silent Service failure in staging: point the checkout API Service at a selector that matches nothing, confirm the endpoints disappear, then restore the correct selector and prove endpoints return.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Break the Service selector to a label no pod has.', command: `kubectl patch service checkout-api -n checkout -p '{"spec":{"selector":{"app":"checkout-api-v2"}}}'` },
        { text: 'Confirm the endpoint list is empty.', command: 'kubectl get endpoints checkout-api -n checkout' },
        { text: 'Restore the correct selector and verify endpoints.', command: `kubectl patch service checkout-api -n checkout -p '{"spec":{"selector":{"app":"checkout-api"}}}'` }
      ],
      checks: [
        { id: 'm8-l6-c1', label: 'Patch the checkout API Service selector', type: 'command', pattern: 'kubectl patch service checkout-api' },
        { id: 'm8-l6-c2', label: 'Inspect the Service endpoints and selector', type: 'command', pattern: 'kubectl get endpoints checkout-api -n checkout' }
      ],
      hints: [
        'The patch is a strategic merge. You can change only the selector.',
        'An empty endpoint list is the proof. Do not wait for an app error that will never come.',
        'The final state check cares about endpoints, not about how many times you patched.'
      ],
      solution: [
        `kubectl patch service checkout-api -n checkout -p '{"spec":{"selector":{"app":"checkout-api-v2"}}}'`,
        'kubectl get endpoints checkout-api -n checkout',
        `kubectl patch service checkout-api -n checkout -p '{"spec":{"selector":{"app":"checkout-api"}}}'`,
        'kubectl get endpoints checkout-api -n checkout'
      ],
      debrief: 'You caused the 502 without touching a pod and fixed it without restarting one. That is the signature of a routing failure. The next time a proxy says 502, check endpoints before logs; it will save you ten minutes and a pointless rollout restart.'
    },
    quiz: {
      question: 'Users get 502s, the app logs show no requests, and the Service endpoints list is empty. What is the best first fix?',
      options: [
        'Align the Service selector with the pod labels',
        'Restart the application pods',
        'Increase the readiness probe timeout',
        'Scale the Deployment up'
      ],
      answer: 0,
      explanation: 'No endpoints means the proxy has no backend and the app never sees traffic. The selector, not the app, is the failing contract.'
    }
  },
  'm9-l1': {
    id: 'm9-l1',
    read: {
      lede: 'A rolling update is a budget: how many pods can be missing while you replace them.',
      body: [
        'A Deployment replaces pods gradually. `maxSurge` allows extra pods above the desired count; `maxUnavailable` allows pods below it. With 6 replicas, maxSurge 1 and maxUnavailable 0, the rollout creates one new pod, waits for it to be ready, then removes one old pod. With maxUnavailable 2, it can take two down at once and finish faster, at the cost of capacity.',
        'The math is the availability guarantee. If the readiness probe is too loose, a broken new pod is considered ready and traffic reaches it. If the probe is too strict, the rollout stalls forever and you have a partial deploy. Watch the rollout with `kubectl rollout status`, not by refreshing a dashboard. The status command is the difference between "it is progressing" and "it has been stuck for eight minutes."'
      ],
      objectives: [
        'Read maxSurge and maxUnavailable from a Deployment strategy',
        'Calculate the minimum available capacity during a rollout',
        'Watch a rollout to completion instead of assuming apply means deployed'
      ],
      keyIdeas: [
        { title: 'Surge buys speed, unavailability buys risk', body: 'Extra pods cost capacity; allowed unavailability costs headroom. Both are explicit knobs.' },
        { title: 'Readiness gates the rollout', body: 'The controller waits for new pods to be ready before removing old ones. A broken readiness probe stalls the whole thing.' }
      ],
      artifact: {
        title: 'Rolling update strategy',
        language: 'yaml',
        code: `spec:
  replicas: 6
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  minReadySeconds: 10
  progressDeadlineSeconds: 600`,
        caption: 'Six replicas with maxUnavailable 0 means the service never drops below six ready pods. It is slower and safer.'
      }
    },
    lab: {
      brief: 'Trigger a rolling restart of checkout-web in staging and watch it complete. Then read the strategy that governs how many pods can be unavailable.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the current rollout strategy.', command: 'kubectl get deployment checkout-web -n checkout -o yaml' },
        { text: 'Trigger a rolling restart.', command: 'kubectl rollout restart deployment/checkout-web -n checkout' },
        { text: 'Watch the rollout reach completion.', command: 'kubectl rollout status deployment/checkout-web -n checkout' }
      ],
      checks: [
        { id: 'm9-l1-c1', label: 'Trigger a rolling restart', type: 'command', pattern: 'kubectl rollout restart deployment/checkout-web' },
        { id: 'm9-l1-c2', label: 'Watch the rollout status', type: 'command', pattern: 'kubectl rollout status deployment/checkout-web' }
      ],
      hints: [
        'A restart changes the pod template annotation, so it creates a new ReplicaSet.',
        '`rollout status` blocks until complete or the progress deadline.',
        'Check the strategy before you judge the speed; maxUnavailable 0 is deliberately slow.'
      ],
      solution: [
        'kubectl get deployment checkout-web -n checkout -o yaml',
        'kubectl rollout restart deployment/checkout-web -n checkout',
        'kubectl rollout status deployment/checkout-web -n checkout'
      ],
      debrief: 'You watched the controller replace pods under a budget instead of all at once. That budget is why a rolling update can be safe and why it can also be slow. In the next lesson you read the revisions that the rollout created.'
    },
    quiz: {
      question: 'With 6 replicas, maxSurge 1, and maxUnavailable 2, what is the minimum number of pods the controller may have available during a rollout?',
      options: [
        '7',
        '4',
        '5',
        '6'
      ],
      answer: 1,
      explanation: 'maxUnavailable 2 means the controller may drop to 4 available pods. maxSurge 1 allows up to 7 total, but availability can dip to 4.'
    }
  },
  'm9-l2': {
    id: 'm9-l2',
    read: {
      lede: 'A revision is a template snapshot. A change cause is the note that makes it useful at 3 AM.',
      body: [
        'Every pod template change creates a new ReplicaSet and a new revision. `kubectl rollout history` lists them, but the default output only gives you the revision number. Annotating `kubernetes.io/change-cause` is the difference between a list of numbers and a story. Do it in the deploy pipeline, automatically, with the image tag and the ticket.',
        'A diff is the other half. Between two revisions, the interesting fields are image, replicas, env, resources, and probes. `kubectl diff` compares a file with live state; revision comparison compares history. If the change cause says "hotfix" and the diff shows an image tag and a replica count moved together, the note is incomplete. Read both before you decide a revision is safe to restore. The revision number is order, not truth.'
      ],
      objectives: [
        'Read revision history with change causes',
        'Annotate a Deployment with a meaningful change cause',
        'Compare two revisions to identify the fields that actually moved'
      ],
      keyIdeas: [
        { title: 'History is per-template', body: 'A config-only change creates a revision even if the image tag did not move. That matters for rollback.' },
        { title: 'Change cause is not automatic', body: 'If the pipeline does not set it, history becomes a list of timestamps and hashes. Automate the annotation.' }
      ],
      artifact: {
        title: 'Revision history with change causes',
        language: 'text',
        code: `REVISION  CHANGE-CAUSE                              IMAGE
1         initial deploy                            growth-experiments:v1.9.1
2         hotfix: experiment allocation             growth-experiments:v1.9.3
3         rollout: growth-experiments v1.9.4        growth-experiments:v1.9.4
4         rollback: revert to v1.9.2                growth-experiments:v1.9.2
5         rollback: restore revision 3              growth-experiments:v1.9.4`,
        caption: 'Revision 4 is a rollback that moved the image backward. The change cause makes that obvious before you read the diff.'
      }
    },
    lab: {
      brief: 'Read the growth-experiments revision history in prod-euw1, annotate the current revision with a useful change cause, and read the history again.',
      context: { clusterId: 'prod-euw1', namespace: 'growth' },
      steps: [
        { text: 'Read the current revision history.', command: 'kubectl rollout history deployment/growth-experiments -n growth' },
        { text: 'Annotate the Deployment with a human change cause.', command: `kubectl annotate deployment/growth-experiments -n growth kubernetes.io/change-cause="inspected rollback to v1.9.2" --overwrite` },
        { text: 'Read the history again to confirm the annotation.', command: 'kubectl rollout history deployment/growth-experiments -n growth' }
      ],
      checks: [
        { id: 'm9-l2-c1', label: 'Read the growth-experiments revision history', type: 'command', pattern: 'kubectl rollout history deployment/growth-experiments' },
        { id: 'm9-l2-c2', label: 'Annotate the Deployment change cause', type: 'command', pattern: 'kubernetes.io/change-cause' }
      ],
      hints: [
        'The annotation goes on the Deployment, not on the pods.',
        'Without `--overwrite`, an existing annotation will refuse to change.',
        'Read the image column as well as the change cause. They can disagree.'
      ],
      solution: [
        'kubectl rollout history deployment/growth-experiments -n growth',
        `kubectl annotate deployment/growth-experiments -n growth kubernetes.io/change-cause="inspected rollback to v1.9.2" --overwrite`,
        'kubectl rollout history deployment/growth-experiments -n growth'
      ],
      debrief: 'You turned revision numbers into a readable trail. That trail is what makes a rollback decision defensible, especially when the previous rollback was itself the bad change. The next lesson makes you pick the right revision under pressure.'
    },
    quiz: {
      question: 'Why is a change-cause annotation more useful than the revision number alone?',
      options: [
        'It makes the rollout faster',
        'It prevents the Deployment from being deleted',
        'It records intent, so an operator can tell a hotfix from a rollback from a config tune',
        'It changes the image digest'
      ],
      answer: 2,
      explanation: 'The revision number tells you order, not intent. A change cause records what the author thought they were doing, which is often the missing context in an incident.'
    }
  },
  'm9-l3': {
    id: 'm9-l3',
    read: {
      lede: 'Rollback creates a new revision. It does not erase the bad one.',
      body: [
        '`kubectl rollout undo` restores the pod template from a target revision and writes a new revision that points at it. History is append-only: revision 5 can contain the template from revision 3. That design is deliberate. You can always see what was rolled back and roll forward again if the rollback was wrong. It also means the revision number is not the version number.',
        'Verification is the part people skip. A rollback is successful when the new pods are ready, the image tag matches the intended revision, the error rate recovers, and logs show normal traffic. The command exiting zero is not verification. If the app has a schema migration in the bad revision, a rollback may be unsafe because the old code cannot read the new schema. That is a judgment call the terminal cannot make for you.'
      ],
      objectives: [
        'Roll back to a specific revision and explain the new revision number',
        'Verify the rollback by image, readiness, and logs',
        'Identify when a rollback is unsafe because of a schema change'
      ],
      keyIdeas: [
        { title: 'Rollback is a forward write', body: 'It adds a revision that reuses an old template. History is never rewritten.' },
        { title: 'Verify beyond the exit code', body: 'Image tag, ready pods, error rate, and logs. The command only says the API accepted the change.' }
      ],
      artifact: {
        title: 'Rollback verification checklist',
        language: 'text',
        code: `[ ] target revision identified and diff reviewed
[ ] new revision created (history shows n+1)
[ ] image tag matches the target template
[ ] all pods ready, no CrashLoopBackOff
[ ] logs show normal requests, no fatal config errors
[ ] error rate and p99 back within baseline
[ ] no schema migration that makes old code unsafe`,
        caption: 'The last line is the one that turns a rollback into an outage. Check it before you press undo.'
      }
    },
    lab: {
      brief: 'growth-experiments in prod-euw1 is running a bad rollback at revision 4. Roll it back to the known-good revision 3, then prove the image tag moved to v1.9.4.',
      context: { clusterId: 'prod-euw1', namespace: 'growth' },
      steps: [
        { text: 'Read the revision history and identify the known-good revision.', command: 'kubectl rollout history deployment/growth-experiments -n growth' },
        { text: 'Roll back to revision 3.', command: 'kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3' },
        { text: 'Verify the image and pod readiness after the rollback.', command: 'kubectl get deployment growth-experiments -n growth -o yaml' }
      ],
      checks: [
        { id: 'm9-l3-c1', label: 'Roll back growth-experiments to revision 3', type: 'command', pattern: 'kubectl rollout undo deployment/growth-experiments.*--to-revision=3' },
        { id: 'm9-l3-c2', label: 'Workload image is back on v1.9.4', type: 'state', predicate: 'workload-image', workload: 'growth-experiments', clusterId: 'prod-euw1', tag: 'v1.9.4' }
      ],
      hints: [
        'Read the history first. Revision 4 is the bad rollback; revision 3 is the version you want.',
        '`--to-revision=3` restores the template, not the revision number. The new revision will be 5.',
        'Verify the image tag. That is the state check, and it is the evidence a human would ask for.'
      ],
      solution: [
        'kubectl rollout history deployment/growth-experiments -n growth',
        'kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3',
        'kubectl rollout status deployment/growth-experiments -n growth',
        'kubectl get deployment growth-experiments -n growth -o yaml'
      ],
      debrief: 'You restored the known-good template and created a new revision in the process. The old bad revision is still visible, which is a feature. The judgment call is whether the bad version changed a schema; if it did, undo alone is not a safe fix.'
    },
    quiz: {
      question: 'You roll back from revision 4 to revision 3. What revision number does the Deployment have afterward?',
      options: [
        'A new revision 5 that contains the revision 3 template',
        'Revision 3, and revision 4 is deleted',
        'Revision 4, because rollback rewrites it',
        'Revision 1, because the history resets'
      ],
      answer: 0,
      explanation: 'Rollback appends a new revision pointing at the old template. History is preserved so you can audit the rollback and roll forward again if needed.'
    }
  },
  'm9-l4': {
    id: 'm9-l4',
    read: {
      lede: 'Choose the blast radius before you need it. Canary and blue-green are different answers.',
      body: [
        'A canary sends a percentage of live traffic to the new version and measures. It limits exposure by traffic share but requires a routing layer that can split traffic and a baseline to compare against. Blue-green runs two full versions and flips all traffic at once. It limits exposure by environment, but the flip is binary and the old environment must stay warm for rollback.',
        'Neither is inherently safer. A canary with a noisy metric is theater. A blue-green with a shared database schema is a trap. The prerequisites are the same: a version identifier, a routing control, a numeric success gate, and a rollback that does not require rebuilding. If any of those is missing, fix that before you run the strategy.'
      ],
      objectives: [
        'Compare canary and blue-green exposure models',
        'Read the current strategy and canary percentage for a workload',
        'Name the routing and rollback prerequisites for either strategy'
      ],
      keyIdeas: [
        { title: 'Canary is a percentage; blue-green is a switch', body: 'Canary gives gradual exposure with measurement. Blue-green gives instant cutover with a warm standby.' },
        { title: 'Shared state breaks both', body: 'A schema or cache change that is not backward compatible makes every traffic strategy unsafe.' }
      ],
      artifact: {
        title: 'Progressive delivery prerequisites',
        language: 'text',
        code: `version identity   labels, image tag, or revision annotation
routing control    weighted ingress, mesh, or two Services
success gate       5xx, p99, readiness, business KPI
observation window long enough to catch slow failures
rollback path      previous digest and a tested undo
state compatibility backward-compatible schema and cache`,
        caption: 'If a line is missing, the strategy is a demo. The state compatibility line is the one that ruins weekends.'
      }
    },
    lab: {
      brief: 'Inspect the checkout API strategy in prod-use1. It is already a canary at 25 percent. Read the rollout state, the Service, and the pods before deciding whether to promote or roll back.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Read the Deployment strategy and canary state.', command: 'kubectl get deployment checkout-api -n checkout -o yaml' },
        { text: 'Check the rollout status.', command: 'kubectl rollout status deployment/checkout-api -n checkout' },
        { text: 'Inspect the Service and pod distribution.', command: 'kubectl get pods -n checkout -l app=checkout-api -o wide' }
      ],
      checks: [
        { id: 'm9-l4-c1', label: 'Read the canary strategy state', type: 'command', pattern: 'kubectl get deployment checkout-api -n checkout -o yaml' },
        { id: 'm9-l4-c2', label: 'Check the checkout rollout status', type: 'command', pattern: 'kubectl rollout status deployment/checkout-api' }
      ],
      hints: [
        'The strategy and canary percentage live in the Deployment spec in this simulation.',
        'A paused canary is not a failed canary. Read the reason before acting.',
        'Check whether both old and new pods are ready; that is the exposure picture.'
      ],
      solution: [
        'kubectl get deployment checkout-api -n checkout -o yaml',
        'kubectl rollout status deployment/checkout-api -n checkout',
        'kubectl get pods -n checkout -l app=checkout-api -o wide',
        'kubectl get svc checkout-api -n checkout'
      ],
      debrief: 'The canary is paused at 25 percent because the error rate is above baseline. That is the strategy working, not failing. The next lesson is the forensics: what changed, and is the right move to promote, abort, or roll back?'
    },
    quiz: {
      question: 'A canary is at 25 percent and error rate is 2.8x baseline. What is the safest next action?',
      options: [
        'Promote to 100 percent to get more data faster',
        'Restart the canary pods and continue',
        'Increase the canary replica count',
        'Pause or abort the rollout and route traffic back to the stable version'
      ],
      answer: 3,
      explanation: 'The gate exists to stop a bad candidate. More exposure produces more errors, not better evidence. Roll back first, then investigate with the canary preserved if possible.'
    }
  },
  'm9-l5': {
    id: 'm9-l5',
    read: {
      lede: 'A failed rollout is a timeline with a pause button. Read the timeline before you press anything.',
      body: [
        'A rollout can fail because new pods never become ready, because the image cannot pull, or because a progress deadline expires. The Deployment reports Progressing False with a reason, the ReplicaSet has old and new counts, and the events name the first failure. Pausing stops forward motion but does not fix anything. Aborting usually means rolling back. The order is: identify the failing revision, decide whether the old version is still healthy, then either fix forward or undo.',
        'Change freezes add a policy layer. During a freeze, a deploy should require an explicit override and an audit entry. A freeze does not prevent a bad deploy that started before it; it prevents new ones. In an incident, breaking the freeze may be the right call, but it should be a documented decision, not a quiet exception.'
      ],
      objectives: [
        'Read a failed rollout reason and the two ReplicaSet counts',
        'Decide between pausing, fixing forward, and rolling back',
        'Explain how a change freeze changes the release decision'
      ],
      keyIdeas: [
        { title: 'Pause buys time, not correctness', body: 'It stops the rollout from progressing. The failing pods remain, and the decision is still yours.' },
        { title: 'Freeze is a process control', body: 'It forces an explicit override and an audit trail. It is not a technical block on the API.' }
      ],
      artifact: {
        title: 'Failed rollout forensics note',
        language: 'text',
        code: `deployment: search-indexer
cluster: prod-euw1
new ReplicaSet: 2 desired, 0 ready (ImagePullBackOff)
old ReplicaSet: 3 desired, 3 ready
progress deadline: exceeded
first event: Failed to pull image "v3.8.0-typo": manifest unknown
decision: rollback to previous revision, keep new RS at 0
follow-up: pin image digest in the deploy template`,
        caption: 'The old ReplicaSet is still healthy. That is the fact that makes rollback the low-risk option.'
      }
    },
    lab: {
      brief: 'A rollout for search-indexer failed in prod-euw1. Read the Deployment status, the events, and the revision history, then state whether the old version is still serving.',
      context: { clusterId: 'prod-euw1', namespace: 'search' },
      steps: [
        { text: 'Describe the Deployment and read the rollout conditions.', command: 'kubectl describe deployment search-indexer -n search' },
        { text: 'Read the events that explain the failure.', command: 'kubectl get events -n search --sort-by=.lastTimestamp' },
        { text: 'Read the revision history before deciding.', command: 'kubectl rollout history deployment/search-indexer -n search' }
      ],
      checks: [
        { id: 'm9-l5-c1', label: 'Describe the failed search-indexer rollout', type: 'command', pattern: 'kubectl describe deployment search-indexer' },
        { id: 'm9-l5-c2', label: 'Read the search namespace events', type: 'command', pattern: 'kubectl get events -n search' }
      ],
      hints: [
        'Look for the first warning, not the last. The later events are consequences.',
        'A failed new ReplicaSet with a healthy old one is a rollback, not a rebuild.',
        'The change freeze status matters if you are about to start another deploy.'
      ],
      solution: [
        'kubectl describe deployment search-indexer -n search',
        'kubectl get events -n search --sort-by=.lastTimestamp',
        'kubectl rollout history deployment/search-indexer -n search',
        'kubectl get pods -n search -o wide'
      ],
      debrief: 'You reconstructed the failure and confirmed the old version was healthy. That is the evidence that makes a rollback safe. The next lesson scales the same decision across three regions, where the blast radius is the whole point.'
    },
    quiz: {
      question: 'A new ReplicaSet is stuck on ImagePullBackOff while the old ReplicaSet is fully ready. What is the lowest-risk action?',
      options: [
        'Increase the new ReplicaSet count',
        'Restart the nodes',
        'Roll back to the previous revision and investigate the image reference',
        'Delete the old ReplicaSet to free capacity'
      ],
      answer: 2,
      explanation: 'The old version is serving. Rolling back restores a known-good template while you fix the image reference; deleting the old set removes your safety net.'
    }
  },
  'm9-l6': {
    id: 'm9-l6',
    read: {
      lede: 'One bad image, three regions, and a rehearsal that makes the real rollback boring.',
      body: [
        "This is a game day, not a surprise. You will push a known-bad growth-experiments image to all three production regions, confirm it breaks, then roll each region back to the same known-good revision. The point is to rehearse the sequence while the stakes are low: set context, confirm revision, undo, verify. In a real incident the commands are the same; only the adrenaline changes.",
        "The hard part is not the undo. It is keeping three contexts straight and proving every region ended on the same image. A rollback that succeeds in two regions and stalls in the third is a version split, and version splits cause cache and routing bugs that look unrelated. Record the target revision before you start, verify each region, and write down the new revision numbers."
      ],
      objectives: [
        'Push a known-bad image in each production context',
        'Roll back to a recorded known-good revision',
        'Verify the restored image tag in each region'
      ],
      keyIdeas: [
        { title: 'Context is part of the command', body: 'The same Deployment name can be healthy in one cluster and broken in another. Always confirm the context.' },
        { title: 'A partial rollback is still an incident', body: 'Three regions on two versions is a split brain for routing and caching. Finish the rollback or declare the exception.' }
      ],
      artifact: {
        title: 'Multi-region rollback record',
        language: 'text',
        code: `service: growth-experiments
bad image: v1.9.2-bad
known good: revision 3 (v1.9.4)
prod-use1   set bad -> undo 3
prod-euw1   set bad -> undo 3
prod-apse1  set bad -> undo 3
verify each: image tag v1.9.4, pods ready
record new revision numbers per region`,
        caption: 'Write the target revision down before you start. Under pressure, "the good one" is not a version.'
      }
    },
    lab: {
      brief: 'Rehearse a multi-region bad release: push the bad growth-experiments image to all three production regions, confirm the crash, then roll every region back to revision 3 and verify the tag.',
      context: { clusterId: 'prod-use1', namespace: 'growth' },
      steps: [
        { text: 'Push the bad image in prod-use1.', command: 'kubectl config use-context prod-use1 && kubectl set image deployment/growth-experiments growth-experiments=vela/growth-experiments:v1.9.2-bad -n growth' },
        { text: 'Push the bad image in prod-euw1.', command: 'kubectl config use-context prod-euw1 && kubectl set image deployment/growth-experiments growth-experiments=vela/growth-experiments:v1.9.2-bad -n growth' },
        { text: 'Push the bad image in prod-apse1.', command: 'kubectl config use-context prod-apse1 && kubectl set image deployment/growth-experiments growth-experiments=vela/growth-experiments:v1.9.2-bad -n growth' },
        { text: 'Roll prod-use1 back to revision 3.', command: 'kubectl config use-context prod-use1 && kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3' },
        { text: 'Roll prod-euw1 back to revision 3.', command: 'kubectl config use-context prod-euw1 && kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3' },
        { text: 'Roll prod-apse1 back to revision 3.', command: 'kubectl config use-context prod-apse1 && kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3' }
      ],
      checks: [
        { id: 'm9-l6-c1', label: 'Push the bad image in a production region', type: 'command', pattern: 'kubectl set image deployment/growth-experiments.*v1.9.2-bad' },
        { id: 'm9-l6-c2', label: 'prod-use1 growth-experiments is back on v1.9.4', type: 'state', predicate: 'workload-image', workload: 'growth-experiments', clusterId: 'prod-use1', tag: 'v1.9.4' }
      ],
      hints: [
        'Confirm the context before every command. Same name, different cluster.',
        'Revision 3 is the known-good template. The rollback creates a new revision number.',
        'The state check reads prod-use1. Still roll back all three regions.'
      ],
      solution: [
        'kubectl config use-context prod-use1',
        'kubectl set image deployment/growth-experiments growth-experiments=vela/growth-experiments:v1.9.2-bad -n growth',
        'kubectl config use-context prod-euw1',
        'kubectl set image deployment/growth-experiments growth-experiments=vela/growth-experiments:v1.9.2-bad -n growth',
        'kubectl config use-context prod-apse1',
        'kubectl set image deployment/growth-experiments growth-experiments=vela/growth-experiments:v1.9.2-bad -n growth',
        'kubectl config use-context prod-use1',
        'kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3',
        'kubectl config use-context prod-euw1',
        'kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3',
        'kubectl config use-context prod-apse1',
        'kubectl rollout undo deployment/growth-experiments -n growth --to-revision=3',
        'kubectl config use-context prod-use1',
        'kubectl get deployment growth-experiments -n growth -o yaml'
      ],
      debrief: 'You created the failure, then restored one known-good template across three contexts. The record of target revision and final image is what lets a reviewer distinguish a complete rollback from a partial one. The next module moves from changing state to explaining it with logs, metrics, and traces.'
    },
    quiz: {
      question: 'Why should you record the target revision number before a multi-region rollback?',
      options: [
        'To make the rollback command run faster',
        'So every region restores the same known-good template, and the result is auditable',
        'Because revisions are deleted after a rollback',
        'Because each region has a different revision numbering scheme'
      ],
      answer: 1,
      explanation: 'Under pressure, "the good one" is ambiguous. A recorded revision and image tag make the rollback consistent across regions and reviewable afterward.'
    }
  },
  'm10-l1': {
    id: 'm10-l1',
    read: {
      lede: 'Logs tell you what happened. Metrics tell you how much. Events tell you what the platform did. Traces tell you where the time went.',
      body: [
        'The four signals answer different questions, and using the wrong one wastes time. A log line explains a single request or failure. A metric aggregates behavior over time and shows whether the problem is broad or narrow. An event records a platform transition, such as a schedule, pull, or probe failure. A trace follows one request across services and shows which span owns the latency.',
        'The operational habit is to start with the signal that can eliminate the most hypotheses. A 502 across all hosts is not a log question first; it is an ingress endpoint question. A p99 regression in one service is a trace and metric question. A pod that will not start is an event and status question. Choosing the signal is half the diagnosis.'
      ],
      objectives: [
        'Match each signal to the question it answers best',
        'Pull events, metrics, and logs for one incident without guessing',
        'Explain why a broad symptom should start at the shared dependency'
      ],
      keyIdeas: [
        { title: 'Aggregate versus instance', body: 'Metrics show scope and trend; logs show the specific line. Use metrics to find the blast radius, logs to explain one case.' },
        { title: 'Events are platform truth', body: 'Scheduling, pulls, probe failures, and evictions are recorded as events before the app can log anything.' }
      ],
      artifact: {
        title: 'Signal selection card',
        language: 'text',
        code: `question                          first signal
did the pod start?                events + describe
is the problem broad or narrow?   metric by service/region
what exactly failed?              log line + trace ID
where is the latency?             trace waterfall
did the platform evict or kill?   events + container state`,
        caption: 'Pick the signal before the tool. Opening a log search for a scheduling failure is how ten minutes disappear.'
      }
    },
    lab: {
      brief: 'For the checkout namespace, collect one example of each signal: recent events, current metrics, and live logs. Then say which one you would open first for a 502 across all hosts.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the most recent platform events.', command: 'kubectl get events -A --sort-by=.lastTimestamp' },
        { text: 'Read current pod usage as a metric snapshot.', command: 'kubectl top pods -n checkout' },
        { text: 'Tail logs across the checkout pods.', command: 'stern checkout -n checkout --since 5m' }
      ],
      checks: [
        { id: 'm10-l1-c1', label: 'Read recent platform events', type: 'command', pattern: 'kubectl get events -A.*--sort-by' },
        { id: 'm10-l1-c2', label: 'Tail logs across checkout pods', type: 'command', pattern: 'stern checkout' }
      ],
      hints: [
        'Events are namespaced; `-A` gives you the platform view.',
        '`kubectl top` is a snapshot, not a time series.',
        'For a broad 502, check the edge and endpoints before reading app logs.'
      ],
      solution: [
        'kubectl get events -A --sort-by=.lastTimestamp',
        'kubectl top pods -n checkout',
        'kubectl logs -n checkout deploy/checkout-web --tail=20',
        'stern checkout -n checkout --since 5m'
      ],
      debrief: 'You used three signals for one namespace and saw how differently they answer. The next lesson follows a log line from stdout through the collector to a query, which is where most observability cost and loss live.'
    },
    quiz: {
      question: 'A pod never starts and the app has no logs. Which signal should you read first?',
      options: [
        'A trace waterfall',
        'The application access log',
        'The SLO dashboard',
        'Kubernetes events and pod status'
      ],
      answer: 3,
      explanation: 'If the container never started, the app never logged. Events and pod status describe the scheduling, pull, or mount failure that happened before the process existed.'
    }
  },
  'm10-l2': {
    id: 'm10-l2',
    read: {
      lede: 'A log line is not an observability strategy. The pipeline is.',
      body: [
        'Structured logs carry fields: timestamp, level, service, pod, trace ID, request ID, duration. Those fields are what make a query possible at scale. An unstructured line with a timestamp and a sentence is searchable only by substring, which is why incident searches devolve into grep and hope. Emit JSON or logfmt, agree on field names, and include the trace ID so a log can lead to a trace.',
        'The pipeline from stdout to storage has stages: a node agent collects, a collector batches and enriches, a backend indexes, and retention deletes. Each stage can drop lines. A collector that OOMs under a traffic spike loses the logs for the exact window you need. Backpressure and dropped-line metrics belong on the same dashboard as error rate. A log platform that silently samples is a debugging tool with a hidden coin flip.'
      ],
      objectives: [
        'Identify the stages between container stdout and a queryable log',
        'Read collector health and spot dropped-line symptoms',
        'Explain why retention and ingest cost are operational choices'
      ],
      keyIdeas: [
        { title: 'Fields make logs queryable', body: 'Service, level, trace ID, and request ID turn a sentence into a filterable event.' },
        { title: 'The pipeline can lose data', body: 'A busy or unhealthy collector drops lines. Dropped-line metrics are part of observability, not an afterthought.' }
      ],
      artifact: {
        title: 'Structured log line',
        language: 'text',
        code: `{"ts":"2026-12-02T02:14:07Z","level":"error","service":"checkout-api",
 "pod":"checkout-api-7d9f-x2k4p","namespace":"checkout",
 "trace_id":"4f9c2a1b8e7d","request_id":"req_8841",
 "http":{"method":"POST","path":"/v1/checkout"},
 "status":502,"duration_ms":1870,
 "msg":"upstream payment-gateway returned 502"}`,
        caption: 'One line, seven useful fields. The trace ID is what turns this into a path to the next service.'
      }
    },
    lab: {
      brief: 'Inspect the observability namespace and the collector workload, then read its recent logs for ingestion errors or drops.',
      context: { clusterId: 'prod-use1', namespace: 'observability' },
      steps: [
        { text: 'List the observability pods and their status.', command: 'kubectl get pods -n observability' },
        { text: 'Describe the collector and its resource limits.', command: 'kubectl describe deployment otel-collector -n observability' },
        { text: 'Read the collector logs for export or backpressure errors.', command: 'kubectl logs -n observability deploy/otel-collector --tail=50' }
      ],
      checks: [
        { id: 'm10-l2-c1', label: 'Read the collector logs', type: 'command', pattern: 'kubectl logs -n observability deploy/otel-collector' },
        { id: 'm10-l2-c2', label: 'Describe the collector workload', type: 'command', pattern: 'kubectl describe deployment otel-collector' }
      ],
      hints: [
        'The collector is a workload like any other; it can be OOMKilled or throttled.',
        'Look for retry, queue, or export failure messages in its logs.',
        'A collector that is healthy but at its memory limit is one traffic spike from dropping data.'
      ],
      solution: [
        'kubectl get pods -n observability',
        'kubectl describe deployment otel-collector -n observability',
        'kubectl logs -n observability deploy/otel-collector --tail=50'
      ],
      debrief: 'You treated the observability pipeline as production infrastructure, because it is. If the collector is unhealthy, every dashboard and search is suspect. The next lesson uses previous logs to investigate the crash that started this module.'
    },
    quiz: {
      question: 'During a traffic spike, logs for the incident window are missing but the app was healthy. What is the most likely cause?',
      options: [
        'The log collector dropped or failed to export lines under backpressure',
        'The application stopped logging because it was healthy',
        'Kubernetes deleted the events before the app could write them',
        'The readiness probe blocked stdout'
      ],
      answer: 0,
      explanation: 'The collector is on the log path and can be overwhelmed. Missing logs during a spike usually point at the pipeline, not at the app.'
    }
  },
  'm10-l3': {
    id: 'm10-l3',
    read: {
      lede: 'The current container may be innocent. The previous one is the suspect.',
      body: [
        'When a container restarts, the current logs start fresh. `--previous` reads the logs from the terminated instance, which is where the crash message lives. This is the single most useful flag in a CrashLoopBackOff investigation. If the container is waiting in backoff, current logs may be empty and previous logs are the only evidence.',
        'Correlation is the next step. A structured log line carries a trace ID and a request ID. Use them to move from a log to a trace, and from a trace to the span that failed. `--since` narrows the window so you are not reading a day of noise. `stern` tails multiple pods at once, which is how you tell whether one pod is failing or all of them are. The lab uses all three on the staging checkout crash.'
      ],
      objectives: [
        'Read previous-container logs during a restart loop',
        'Narrow a search with `--since` and a grep for the failure signature',
        'Use stern to compare behavior across pods'
      ],
      keyIdeas: [
        { title: 'Previous logs are the crash scene', body: 'They belong to the instance that died. The current instance may not have logged anything yet.' },
        { title: 'Trace IDs connect the signals', body: 'A log line with a trace ID is a doorway into the request path, not a dead end.' }
      ],
      artifact: {
        title: 'Log query sequence for a crash loop',
        language: 'bash',
        code: `kubectl logs -n checkout -l app=checkout-api --previous --tail=50
kubectl logs -n checkout -l app=checkout-api --since=15m | grep -i fatal
stern checkout --since 5m -n checkout
kubectl logs -n checkout -l app=checkout-api --timestamps --tail=20
kubectl logs -n checkout -l app=checkout-api --since=1h | grep -c error
kubectl get pods -n checkout -l app=checkout-api -o wide`,
        caption: 'Previous, then since, then multi-pod. Each step broadens the window without losing the failure signature.'
      }
    },
    lab: {
      brief: 'The staging checkout API is in a restart loop. Read the previous logs, filter for the fatal line, and tail all checkout pods to see whether the failure is universal.',
      context: { clusterId: 'staging-usw2', namespace: 'checkout' },
      steps: [
        { text: 'Read the previous container logs.', command: 'kubectl logs -n checkout -l app=checkout-api --previous --tail=50' },
        { text: 'Filter the last 15 minutes for the fatal signature.', command: `kubectl logs -n checkout -l app=checkout-api --since=15m | grep -i fatal` },
        { text: 'Tail all checkout pods for the same pattern.', command: 'stern checkout -n checkout --since 5m' }
      ],
      checks: [
        { id: 'm10-l3-c1', label: 'Read previous container logs', type: 'command', pattern: 'kubectl logs -n checkout -l app=checkout-api --previous' },
        { id: 'm10-l3-c2', label: 'Tail logs across checkout pods', type: 'command', pattern: 'stern checkout' }
      ],
      hints: [
        'Add `--previous` before you decide the current container is quiet.',
        '`--since=15m` plus grep is faster than reading every line.',
        'If stern shows the same fatal line from every pod, the bug is in the shared config, not one replica.'
      ],
      solution: [
        'kubectl logs -n checkout -l app=checkout-api --previous --tail=50',
        `kubectl logs -n checkout -l app=checkout-api --since=15m | grep -i fatal`,
        'stern checkout -n checkout --since 5m'
      ],
      debrief: 'The fatal config line appeared in every replica, which rules out a single bad node or pod. That is the value of multi-pod logs. Next we move from individual lines to the aggregate metrics that tell you whether the problem is getting better or worse.'
    },
    quiz: {
      question: 'A CrashLoopBackOff pod shows no current logs. What is the best next command?',
      options: [
        '`kubectl top pod` for memory usage',
        '`kubectl logs --previous` for the terminated container instance',
        '`kubectl delete pod` to force a fresh start',
        '`kubectl scale` to zero and back'
      ],
      answer: 1,
      explanation: 'The current instance may not have started or logged. The previous instance holds the crash output that explains the loop.'
    }
  },
  'm10-l4': {
    id: 'm10-l4',
    read: {
      lede: 'A dashboard should answer a question. If it only fills a grid cell, delete it.',
      body: [
        'RED covers request-driven services: rate, errors, duration. USE covers resources: utilization, saturation, errors. Most service dashboards need RED on top and USE underneath. A panel with no unit, no time range, and no threshold is decoration. A panel that shows a number without a comparison window cannot tell you whether today is normal.',
        'The practical test is the question. "Is checkout healthy?" needs error rate, p99, and saturation against a baseline. "Why is checkout slow?" needs latency by endpoint or dependency, plus a trace. "Will it fall over?" needs headroom and queue depth. Build panels for those questions and link them to the logs and traces that explain the number. A dashboard that cannot be acted on is a poster.'
      ],
      objectives: [
        'Map RED and USE metrics to the questions they answer',
        'Read rate, error, and duration for a service together',
        'Identify a panel that cannot support an operational decision'
      ],
      keyIdeas: [
        { title: 'RED for requests, USE for resources', body: 'Rate, errors, duration describe the service. Utilization, saturation, errors describe the resource under it.' },
        { title: 'Comparisons need a baseline', body: 'A p99 of 300ms means nothing without the objective or the previous window. Context is part of the metric.' }
      ],
      artifact: {
        title: 'Service dashboard question map',
        language: 'text',
        code: `panel                  metric                  question
traffic                rate(requests[5m])      are we serving?
errors                 rate(5xx[5m])           are we failing?
latency                p50/p95/p99             are we slow?
saturation             cpu/mem vs limit        are we close?
restarts               increase(restarts[1h])  are we crashing?
headroom               requests vs allocatable can we absorb a loss?`,
        caption: 'Every panel maps to a question and a decision. The headroom panel is the one capacity reviews actually need.'
      }
    },
    lab: {
      brief: 'Read the checkout service metrics from the cluster side: current usage, horizontal scaling state, and the workloads that produce the signal. Then decide which panel you would open for a latency complaint.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Read pod CPU and memory usage.', command: 'kubectl top pods -n checkout' },
        { text: 'Read the horizontal pod autoscaler state.', command: 'kubectl get hpa -A' },
        { text: 'Read the checkout Deployments and their replicas.', command: 'kubectl get deployments -n checkout' }
      ],
      checks: [
        { id: 'm10-l4-c1', label: 'Read checkout pod usage', type: 'command', pattern: 'kubectl top pods -n checkout' },
        { id: 'm10-l4-c2', label: 'Read the autoscaler state', type: 'command', pattern: 'kubectl get hpa' }
      ],
      hints: [
        '`kubectl top` is utilization, not saturation. Compare it with requests and limits.',
        'HPA current versus desired replicas tells you whether scaling is keeping up.',
        'For latency, start with the duration panel and a trace, not with restarts.'
      ],
      solution: [
        'kubectl top pods -n checkout',
        'kubectl get hpa -A',
        'kubectl get deployments -n checkout'
      ],
      debrief: 'You pulled the resource side of RED/USE and the autoscaler state. The next lesson is the budget those signals feed: how much failure can the service afford before the SLO is gone?'
    },
    quiz: {
      question: 'Which metric set best answers "is the checkout service healthy right now?"',
      options: [
        'Image layer sizes',
        'The number of ConfigMaps in the namespace',
        'Request rate, error rate, and latency percentiles against the objective',
        'Total pod count and node count'
      ],
      answer: 2,
      explanation: 'RED metrics describe the service from the caller perspective. Pod and node counts are capacity context, not a health verdict.'
    }
  },
  'm10-l5': {
    id: 'm10-l5',
    read: {
      lede: 'An error budget is permission to fail slowly. Burn rate is how fast you are spending it.',
      body: [
        'An SLO is a target over a window: 99.9 percent of requests succeed over 30 days. The error budget is the complement: 0.1 percent of requests may fail. At 1,840 requests per second, that is a specific number of failed requests, not a vibe. Burn rate compares the current failure rate with the rate that would exhaust the budget exactly at the end of the window. A burn rate of 4.2 means you are spending the budget 4.2 times too fast.',
        'The judgment call is when to page. A slow burn over a day may be a ticket. A fast burn over an hour is a page, because the budget will be gone before anyone reads the ticket. Multi-window alerts reduce noise: require both a short and a long window to agree before paging. The goal is not zero errors. It is spending the budget on changes that are worth it, and knowing when you have spent it.'
      ],
      objectives: [
        'Convert an SLO objective into an error budget in requests or minutes',
        'Interpret burn rate as a multiple of the sustainable failure rate',
        'Choose a paging threshold based on burn speed, not just error count'
      ],
      keyIdeas: [
        { title: 'Budget is finite', body: 'A 99.9 percent SLO permits 0.1 percent failures. At high traffic, that is still a lot of failed requests.' },
        { title: 'Burn rate is urgency', body: 'The same error rate matters more when the window is short and the budget is small. Burn rate encodes that.' }
      ],
      artifact: {
        title: 'Error budget calculation',
        language: 'text',
        code: `service: checkout-api
slo: 99.9% availability over 30d
traffic: 1840 req/s
allowed failure: 0.001 * 1840 = 1.84 req/s
30d budget: 1.84 * 2592000 = ~4.77M failed requests
current error rate: 1.8% (33.1 req/s)
burn rate: 0.018 / 0.001 = 18x
remaining budget: 43 minutes
page: yes, fast burn`,
        caption: 'This is why a 1.8 percent error rate is a page at 1,840 req/s. The percentage looks small; the budget does not.'
      }
    },
    lab: {
      brief: 'Checkout is at risk on its SLO. Estimate the failing-request volume from the last hour of logs, compare it with the budget, and read current usage. Then decide whether this is a page or a ticket.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Count the 5xx lines in the last hour of checkout logs.', command: `kubectl logs -n checkout -l app=checkout-api --since=1h | grep -c ' 5[0-9][0-9] '` },
        { text: 'Read the service load and pod usage.', command: 'kubectl top pods -n checkout' },
        { text: 'Read the deployment state and revision.', command: 'kubectl get deployment checkout-api -n checkout' }
      ],
      checks: [
        { id: 'm10-l5-c1', label: 'Count recent 5xx log lines', type: 'command', pattern: 'kubectl logs -n checkout -l app=checkout-api --since=1h' },
        { id: 'm10-l5-c2', label: 'Read checkout pod usage', type: 'command', pattern: 'kubectl top pods -n checkout' }
      ],
      hints: [
        'The log count is a sample, not the full budget. The SLO engine has the authoritative number.',
        'Burn rate is error rate divided by the allowed error rate. A value above 1 is spending too fast.',
        'A fast burn over minutes is a page even if the absolute error count looks small.'
      ],
      solution: [
        `kubectl logs -n checkout -l app=checkout-api --since=1h | grep -c ' 5[0-9][0-9] '`,
        'kubectl top pods -n checkout',
        'kubectl get deployment checkout-api -n checkout'
      ],
      debrief: 'You connected raw logs to the budget question. The percentage of failed requests is only half the story; traffic volume decides how much budget that percentage consumes. The next lesson turns this into an alert that pages a human with a useful message.'
    },
    quiz: {
      question: 'An SLO is 99.9 percent over 30 days and current burn rate is 18x. What does that mean?',
      options: [
        'The budget is being spent 18 times faster than sustainable and will exhaust soon',
        'The service is 18 percent slower than the objective',
        'The error budget has 18 days remaining',
        'The SLO window has 18 hours left'
      ],
      answer: 0,
      explanation: 'Burn rate compares the current failure rate with the rate that spends the budget exactly over the window. An 18x burn exhausts a 30-day budget in well under two days.'
    }
  },
  'm10-l6': {
    id: 'm10-l6',
    read: {
      lede: 'An alert that arrives without a next step is a notification, not a page.',
      body: [
        'A useful alert has a symptom, a threshold, a window, a severity, and a runbook link. It fires on something a human can act on, with enough context to start. "CPU is 80 percent" is not a symptom. "Checkout 5xx rate above 2 percent for 5 minutes" is. Log-based alerts are powerful and easy to make noisy: a single error line is not an incident, a sustained pattern is.',
        'The paging policy matters as much as the rule. Page on fast burn and customer-visible symptoms. Ticket on slow burn and capacity trends. Silence during a known maintenance window, not during an incident you do not want to look at. Every page should have an owner, a runbook, and a way to say "this is expected" without muting the whole service.'
      ],
      objectives: [
        'Write a log-based alert condition with a threshold and window',
        'Choose page versus ticket based on customer impact and burn speed',
        'Attach context and a runbook so the page is actionable'
      ],
      keyIdeas: [
        { title: 'Alert on symptoms, not causes', body: 'A CPU threshold is a cause. A 5xx rate is a symptom. Page on the thing users feel.' },
        { title: 'Every page needs a next step', body: 'Runbook, dashboard, and owner. Otherwise the responder starts from zero at 2 AM.' }
      ],
      artifact: {
        title: 'Log-based alert rule',
        language: 'text',
        code: `name: checkout-5xx-fast-burn
source: logs
filter: service=checkout-api level=error status>=500
condition: count > 20 in 5m
compare: baseline 5m prior
severity: page
runbook: /runbooks/checkout-5xx
context: cluster, namespace, pod, trace_id sample
owner: @checkout-oncall`,
        caption: 'The filter and threshold are the rule. The runbook and owner are why the page is worth waking someone for.'
      }
    },
    lab: {
      brief: 'Tail checkout logs for ten minutes, count the error lines, and read the recent events. Then decide whether the current rate would justify a page or a ticket.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Tail checkout logs across pods.', command: 'stern checkout -n checkout --since 10m' },
        { text: 'Count error lines in the same window.', command: 'kubectl logs -n checkout -l app=checkout-api --since=10m | grep -i error | wc -l' },
        { text: 'Read the recent platform events.', command: 'kubectl get events -n checkout --sort-by=.lastTimestamp' }
      ],
      checks: [
        { id: 'm10-l6-c1', label: 'Tail checkout logs across pods', type: 'command', pattern: 'stern checkout' },
        { id: 'm10-l6-c2', label: 'Count error lines in the window', type: 'command', pattern: 'kubectl logs.*grep -i error' }
      ],
      hints: [
        'A count over ten minutes is not a rate. Divide by the window before comparing with a threshold.',
        'One error line from one pod is not a page. A sustained pattern across pods is.',
        'The runbook and the trace ID are part of the alert, not optional extras.'
      ],
      solution: [
        'stern checkout -n checkout --since 10m',
        'kubectl logs -n checkout -l app=checkout-api --since=10m | grep -i error | wc -l',
        'kubectl get events -n checkout --sort-by=.lastTimestamp'
      ],
      debrief: 'You evaluated a log signal as an alert candidate instead of staring at a count. The threshold and window are the policy; the runbook is the product. In the next module we back up the data that makes all of this worth recovering.'
    },
    quiz: {
      question: 'Which alert is most actionable at 2 AM?',
      options: [
        'Node CPU above 60 percent for 1 minute',
        'Any error line in any service log',
        'Disk usage above 40 percent',
        'Checkout 5xx rate above 2 percent for 5 minutes, with runbook and dashboard links'
      ],
      answer: 3,
      explanation: 'It names a customer-visible symptom, a threshold, and a window, and it gives the responder a next step. The others are causes or raw noise.'
    }
  },
  'm11-l1': {
    id: 'm11-l1',
    read: {
      lede: 'Different data fails differently. Back it up like you know which is which.',
      body: [
        'etcd holds the desired state of the cluster: objects, RBAC, secrets metadata, and the API server data. A PVC holds application data. Registry metadata holds image manifests and tags. Config holds ConfigMaps, policies, and controller settings. Secrets hold credentials, which may live in etcd but need their own handling for rotation and access. One backup policy cannot cover all five well.',
        'The correct question is not "are we backing up?" It is "for each data class, what is the RPO, where is the copy, who can restore it, and when did we last prove it?" A namespace with no PVCs still needs its manifests. A cluster with a great etcd backup still loses uploaded files if the PVCs are ignored. Build the coverage matrix before you build the schedule.'
      ],
      objectives: [
        'Separate the five data classes and their failure modes',
        'Map each class to a backup mechanism and owner',
        'Identify a coverage gap before an incident finds it'
      ],
      keyIdeas: [
        { title: 'etcd is not application data', body: 'Restoring etcd recovers objects, not the bytes on a PVC. They need separate strategies.' },
        { title: 'The matrix is the argument', body: 'Cluster by data class, with age and verification status, exposes gaps faster than a policy document.' }
      ],
      artifact: {
        title: 'Backup coverage matrix',
        language: 'text',
        code: `cluster       etcd        pvc         registry    config      secrets
prod-use1     42m ago     3h ago      6h ago      12m ago     12m ago
prod-euw1     26h ago WARN 3h ago     6h ago      12m ago     12m ago
prod-apse1    38m ago     4h ago      6h ago      12m ago     12m ago
staging-usw2  22m ago     1h ago      2h ago      8m ago      8m ago
edge-gru      51m ago     n/a         6h ago      14m ago     14m ago`,
        caption: 'One warning cell is enough to fail a DR review. The matrix makes it visible without reading five runbooks.'
      }
    },
    lab: {
      brief: 'Inventory the backup systems for the platform: platform restore points, Velero backups, volume snapshots, and the secrets that protect them. Find the coverage gap.',
      context: { clusterId: 'prod-euw1', namespace: 'platform-system' },
      steps: [
        { text: 'List the platform restore points and their data classes.', command: 'vela backup list' },
        { text: 'List Velero backups and their status.', command: 'velero backup get' },
        { text: 'Inspect volume snapshots across namespaces.', command: 'kubectl get volumesnapshot -A' }
      ],
      checks: [
        { id: 'm11-l1-c1', label: 'List platform restore points', type: 'command', pattern: 'vela backup list' },
        { id: 'm11-l1-c2', label: 'List Velero backups', type: 'command', pattern: 'velero backup get' }
      ],
      hints: [
        'The platform tool and Velero show different views of the same storage story.',
        'Check the age, not just the status. A succeeded backup from 26 hours ago may miss the RPO.',
        'Volume snapshots are namespaced; a cluster-wide list is the only way to see coverage.'
      ],
      solution: [
        'vela backup list',
        'velero backup get',
        'kubectl get volumesnapshot -A',
        'kubectl get secrets -n payments'
      ],
      debrief: 'You built the coverage picture instead of trusting a dashboard badge. The prod-euw1 etcd backup is 26 hours old, which is the gap this module will make you fix. The next lesson turns coverage into a policy with schedule, retention, and immutability.'
    },
    quiz: {
      question: 'A cluster has a verified etcd snapshot every six hours but no PVC backups. What can still be lost?',
      options: [
        'The RBAC policies',
        'The Deployment revisions',
        'Application data written to persistent volumes',
        'The Kubernetes object definitions'
      ],
      answer: 2,
      explanation: 'etcd stores objects, not the bytes on a PVC. A perfect control-plane backup does not recover uploaded files, database files, or ledger data.'
    }
  },
  'm11-l2': {
    id: 'm11-l2',
    read: {
      lede: 'RPO is a promise, retention is a bill, immutability is a control. Do not confuse them.',
      body: [
        'Recovery point objective is how much data you can afford to lose, expressed in time. A six-hour etcd schedule with a 60-minute RPO is already broken. Retention is how long you keep restore points; it drives storage cost and your ability to recover from a slow-burning corruption. Immutability means a restore point cannot be altered or deleted for a period, which is the control that survives ransomware and a bad script with delete permissions.',
        'The policy also needs a target and an owner. A backup that lives in the same account and region as the cluster is a copy, not a disaster recovery strategy. Encrypt it, restrict who can delete it, and test restore on a schedule. The schedule is only real if the job succeeds; a CronJob that has been failing silently for 26 hours is worse than no schedule because it creates false confidence.'
      ],
      objectives: [
        'Read a backup policy schedule, retention, target, and immutability',
        'Check whether the schedule satisfies the stated RPO',
        'Detect a silently failing backup window'
      ],
      keyIdeas: [
        { title: 'RPO is arithmetic', body: 'A six-hour schedule cannot meet a one-hour RPO. The schedule either changes or the promise does.' },
        { title: 'Immutability is separate from encryption', body: 'Encryption protects confidentiality. Immutability protects against deletion and tampering, including by an administrator.' }
      ],
      artifact: {
        title: 'etcd backup policy',
        language: 'yaml',
        code: `apiVersion: backup.vela.io/v1
kind: BackupPolicy
metadata: {name: prod-euw1-etcd}
spec:
  dataClass: etcd
  schedule: "0 */6 * * *"
  retention: {daily: 7, weekly: 4, monthly: 12}
  target: s3://vela-backups/prod-euw1/etcd
  encryption: true
  immutability: true
  verification: every-run
  rpoMinutes: 360`,
        caption: 'The schedule and the RPO agree here. If the business asks for 60 minutes, this policy is not the answer; change the schedule first.'
      }
    },
    lab: {
      brief: 'Inspect the backup policies and recent runs. Find the prod-euw1 etcd window that is outside its RPO, then read the policy state that produced it.',
      context: { clusterId: 'prod-euw1', namespace: 'platform-system' },
      steps: [
        { text: 'List restore points with age and verification state.', command: 'vela backup list' },
        { text: 'List the Velero backups that cover the platform.', command: 'velero backup get' },
        { text: 'Read the backup policy state for prod-euw1 etcd.', command: 'kubectl get backup -A' }
      ],
      checks: [
        { id: 'm11-l2-c1', label: 'List restore points with age', type: 'command', pattern: 'vela backup list' },
        { id: 'm11-l2-c2', label: 'List Velero backups', type: 'command', pattern: 'velero backup get' }
      ],
      hints: [
        'The age of the last success is the number that matters, not the next scheduled run.',
        'A failed run can still appear in a list. Read the error.',
        'The policy target and immutability flags are part of the control, not decoration.'
      ],
      solution: [
        'vela backup list',
        'velero backup get',
        'kubectl get backup -A'
      ],
      debrief: 'You found a schedule that exists but is not meeting its promise. That is the most dangerous backup state because the dashboard can still look green. The next lesson goes down to the etcd snapshot itself and makes you save, verify, and restore one.'
    },
    quiz: {
      question: 'A policy runs every six hours but the service RPO is 60 minutes. What is the correct conclusion?',
      options: [
        'Six-hour backups are fine if the restore is fast',
        'The schedule cannot meet the RPO; change the schedule or renegotiate the promise',
        'The RPO is automatically satisfied because the backup is encrypted',
        'The retention policy will compensate for the gap'
      ],
      answer: 1,
      explanation: 'RPO is about the maximum tolerable data loss window. A six-hour interval can lose up to six hours, regardless of restore speed or retention.'
    }
  },
  'm11-l3': {
    id: 'm11-l3',
    read: {
      lede: 'An etcd snapshot is a bet that you can rebuild the control plane from a file. Verify the bet.',
      body: [
        'etcd stores the cluster state as a replicated log. `etcdctl snapshot save` writes a consistent point-in-time copy. `snapshot status` reports the revision, total keys, and size, which is how you confirm the file is readable before you need it. Restoring is not a rolling operation: you restore to a data directory, then point the etcd member at it. In a multi-member cluster, quorum and member identity make this delicate.',
        'The dangerous part is the restore target. A snapshot restores the API objects as of that moment, so every change after that point is gone. If you restore a snapshot from before a critical ConfigMap change, the cluster comes back with the old config and may immediately fail again. Record the snapshot time, the reason, and the expected data loss. A control-plane recovery without that note is a second incident waiting for a review.'
      ],
      objectives: [
        'Save an etcd snapshot and read its status metadata',
        'Explain why a restore is a point-in-time rollback of API objects',
        'Record the expected data loss before restoring a control plane'
      ],
      keyIdeas: [
        { title: 'Status proves readability', body: 'Revision, key count, and size tell you the snapshot is structurally valid. Do it before the incident.' },
        { title: 'Restore is not merge', body: 'You get the cluster as of the snapshot. Everything after that instant is gone from the API.' }
      ],
      artifact: {
        title: 'etcd snapshot commands with verification',
        language: 'bash',
        code: `etcdctl snapshot save /home/sre/labs/etcd-prod-use1.db
etcdctl snapshot status /home/sre/labs/etcd-prod-use1.db
etcdctl snapshot restore /home/sre/labs/etcd-prod-use1.db \\
  --data-dir=/home/sre/labs/etcd-restore
ls -lh /home/sre/labs/etcd-prod-use1.db
du -sh /home/sre/labs/etcd-restore`,
        caption: 'Save, status, restore to a scratch directory, then inspect. The restore target is a new data directory, not the live member.'
      }
    },
    lab: {
      brief: 'Take an etcd snapshot for prod-use1, verify its status metadata, and restore it into a scratch data directory. You are proving the file works without touching the live control plane.',
      context: { clusterId: 'prod-use1', namespace: 'kube-system' },
      steps: [
        { text: 'Save a snapshot to the lab directory.', command: 'etcdctl snapshot save /home/sre/labs/etcd-prod-use1.db' },
        { text: 'Read the snapshot status and revision.', command: 'etcdctl snapshot status /home/sre/labs/etcd-prod-use1.db' },
        { text: 'Restore into a scratch directory and inspect the result.', command: 'etcdctl snapshot restore /home/sre/labs/etcd-prod-use1.db --data-dir=/home/sre/labs/etcd-restore' }
      ],
      checks: [
        { id: 'm11-l3-c1', label: 'Save the etcd snapshot', type: 'command', pattern: 'etcdctl snapshot save' },
        { id: 'm11-l3-c2', label: 'Read the snapshot status', type: 'command', pattern: 'etcdctl snapshot status' }
      ],
      hints: [
        'Save first, then status. Status on a missing file proves nothing.',
        'The restore target must be an empty or new data directory.',
        'Write down the snapshot time and revision. That is your actual recovery point.'
      ],
      solution: [
        'etcdctl snapshot save /home/sre/labs/etcd-prod-use1.db',
        'etcdctl snapshot status /home/sre/labs/etcd-prod-use1.db',
        'etcdctl snapshot restore /home/sre/labs/etcd-prod-use1.db --data-dir=/home/sre/labs/etcd-restore',
        'ls -lh /home/sre/labs/etcd-prod-use1.db'
      ],
      debrief: 'You produced and verified a control-plane restore artifact without endangering the live cluster. The revision in the status output is the point in time you would return to. In a real recovery, that number is the first thing the incident review will ask for.'
    },
    quiz: {
      question: 'Before restoring an etcd snapshot to recover a deleted namespace, what must you accept?',
      options: [
        'Only the deleted namespace is restored and everything else is current',
        'PVC data is restored automatically with the objects',
        'The snapshot must be older than 24 hours',
        'All API changes after the snapshot time are lost'
      ],
      answer: 3,
      explanation: 'An etcd restore is a point-in-time rollback of API state. Changes after that point disappear, and PVC bytes are not included.'
    }
  },
  'm11-l4': {
    id: 'm11-l4',
    read: {
      lede: 'A volume snapshot is a block-device photograph. Whether the app can use it is a separate question.',
      body: [
        'A CSI snapshot captures the volume at a moment. If the app was writing, the result is crash-consistent: recoverable the way a power-cut is recoverable. For a database, that can mean replaying a log or losing recent commits. Application-consistent backups add a quiesce step: flush, freeze, snapshot, unfreeze. That step usually lives in a pre-backup hook or an operator, not in the storage driver.',
        'The other half is scope. A PVC snapshot covers one claim, not the namespace manifests, Secrets, or ConfigMaps that make the app work. Restoring the volume into a namespace without the right Deployment and config gives you data that nothing can read. A good backup run records both: the volume snapshot and the configuration needed to mount it.'
      ],
      objectives: [
        'Explain why a volume snapshot alone is not an application backup',
        'Verify snapshot readiness before treating it as a restore point',
        'Combine volume and configuration scope in one backup plan'
      ],
      keyIdeas: [
        { title: 'Crash-consistent is not app-consistent', body: 'The storage layer cannot flush your database. Quiesce is an application contract.' },
        { title: 'Volume plus config', body: 'Data without the manifests and Secrets is an unusable pile of bytes. Back up both scopes.' }
      ],
      artifact: {
        title: 'Application-consistent backup plan',
        language: 'yaml',
        code: `preBackup:
  exec:
    command: ["/usr/local/bin/db", "flush-and-pause"]
snapshot:
  volumeSnapshotClassName: csi-gp3-snap
  source:
    persistentVolumeClaimName: ledger-data
postBackup:
  exec:
    command: ["/usr/local/bin/db", "resume"]
configScope:
  - deployment/ledger-worker
  - configmap/ledger-config
  - secret/ledger-db`,
        caption: 'The hook is the difference between a recoverable database and a forensic artifact. The config scope is what makes it runnable again.'
      }
    },
    lab: {
      brief: 'Inspect volume snapshots and PVCs in the data namespace, then create a PVC-scoped backup and confirm it appears as a restore point.',
      context: { clusterId: 'staging-usw2', namespace: 'data' },
      steps: [
        { text: 'List volume snapshots across namespaces.', command: 'kubectl get volumesnapshot -A' },
        { text: 'List the PVCs that those snapshots cover.', command: 'kubectl get pvc -n data' },
        { text: 'Create a PVC-scoped backup for the data namespace.', command: 'vela backup create --namespace data --type pvc' }
      ],
      checks: [
        { id: 'm11-l4-c1', label: 'Inspect PVC coverage in the data namespace', type: 'command', pattern: 'kubectl get pvc -n data' },
        { id: 'm11-l4-c2', label: 'Create a PVC-scoped backup', type: 'command', pattern: 'vela backup create.*--type pvc' }
      ],
      hints: [
        'A snapshot object can exist while its ready status is false. Check readiness.',
        'The PVC name is the link between the workload and the snapshot.',
        'Config and Secrets are not in the volume snapshot. Plan for both.'
      ],
      solution: [
        'kubectl get volumesnapshot -A',
        'kubectl get pvc -n data',
        'vela backup create --namespace data --type pvc',
        'vela backup list'
      ],
      debrief: 'You connected a claim to a snapshot and created a restore point. The operational gap is the app consistency question: if the database was writing, this is a crash-consistent artifact. The next lesson is the drill that proves whether it is enough.'
    },
    quiz: {
      question: 'What does an application-consistent backup add that a crash-consistent volume snapshot does not?',
      options: [
        'A quiesce or flush step so the on-disk state is safe for the app to recover',
        'A second copy in another region',
        'Encryption at rest',
        'A larger retention window'
      ],
      answer: 0,
      explanation: 'The snapshot is still a point-in-time copy, but the app has been flushed or paused so the copy is transactionally usable, not a power-cut image.'
    }
  },
  'm11-l5': {
    id: 'm11-l5',
    read: {
      lede: 'A restore drill is a measurement, not a morale event. Time it and check the data.',
      body: [
        'A DR drill has a timer, a checklist, and a verification step. The clock starts when the incident is declared and stops when the service is serving correct data. RPO is the gap between the restore point and the incident. RTO is the elapsed time to recovery. Both are measurements, and both should be compared with the targets, not with a feeling.',
        'The drill should include a failure. A restore that only works when the target is empty and the operator has root is not a plan. Test into a staging namespace, test with a missing Secret, test with a partial restore. The point is to find the preflight check you forgot before a real incident does. Record the result, including the awkward parts, in the DR report.'
      ],
      objectives: [
        'Run a timed restore drill and measure RPO and RTO',
        'Verify data integrity after the restore, not just pod readiness',
        'Record a failed or partial drill honestly'
      ],
      keyIdeas: [
        { title: 'Timer plus checksum', body: 'A drill without a clock is a rehearsal. A drill without verification is a demo.' },
        { title: 'Practice the awkward path', body: 'Missing Secret, partial restore, wrong target. The drill exists to expose those before production does.' }
      ],
      artifact: {
        title: 'DR drill report',
        language: 'text',
        code: `drill: payments namespace PVC restore
restore point: rp-002 (PVC, created 03:42Z)
incident declared: 04:10Z
restore started: 04:14Z
service serving: 04:52Z
RPO achieved: 28 minutes
RTO achieved: 42 minutes
integrity: object count 1,204/1,204, checksum match
result: passed with one preflight miss (target quota)`,
        caption: 'The preflight miss is the valuable part. That is the finding that prevents the next drill from failing in production.'
      }
    },
    lab: {
      brief: 'Run a timed restore drill for the payments namespace, verify the restore point beforehand, and record the RPO you achieve. The platform tool creates the drill record.',
      context: { clusterId: 'staging-usw2', namespace: 'payments' },
      steps: [
        { text: 'Verify the restore point you intend to use.', command: 'vela backup verify rp-002' },
        { text: 'Run the namespace restore drill.', command: 'vela dr drill --name "payments-pvc-restore"' },
        { text: 'Confirm the workload is serving after the drill.', command: 'kubectl get pods -n payments -o wide' }
      ],
      checks: [
        { id: 'm11-l5-c1', label: 'Verify the restore point before the drill', type: 'command', pattern: 'vela backup verify rp-002' },
        { id: 'm11-l5-c2', label: 'Run the namespace restore drill', type: 'command', pattern: 'vela dr drill' }
      ],
      hints: [
        'Verify the restore point first. A drill on an unverified backup measures the wrong thing.',
        'Start your timer when you declare the incident, not when the restore command returns.',
        'The drill result should include the achieved RPO and RTO, not just passed.'
      ],
      solution: [
        'vela backup verify rp-002',
        'vela dr drill --name "payments-pvc-restore"',
        'kubectl get pods -n payments -o wide',
        'vela backup list'
      ],
      debrief: 'You measured instead of asserting. The number that matters is not the drill status; it is the RPO and RTO you would report to the business. The final lab removes the safety net and makes you restore a namespace with verification evidence.'
    },
    quiz: {
      question: 'A drill restores the namespace in 40 minutes, but the restore point was 2 hours old. What are the achieved RTO and RPO?',
      options: [
        'RTO 2 hours, RPO 2 hours',
        'RTO 40 minutes, RPO 2 hours',
        'RTO 2 hours, RPO 40 minutes',
        'RTO 40 minutes, RPO 40 minutes'
      ],
      answer: 1,
      explanation: 'RTO is elapsed recovery time. RPO is the data-loss window between the restore point and the incident. They measure different things.'
    }
  },
  'm11-l6': {
    id: 'm11-l6',
    read: {
      lede: 'The restore is not done when the command exits. It is done when the data is proven.',
      body: [
        'A namespace restore has layers: objects, configuration, Secrets, and persistent data. Each layer can succeed or fail independently, which is why a partial restore is a real outcome. The preflight checks capacity, name conflicts, and version compatibility. The restore runs. The verification checks object counts, checksums, pod readiness, and a smoke request. Only then do you point traffic at it.',
        'The trap is restoring into the same broken target and calling it recovery. If the original namespace has a bad ConfigMap, restoring the namespace restores the bad config too. Sometimes the correct move is a new namespace, a fixed Secret, and a DNS switch. That is a judgment call, and the evidence is the difference between "the restore completed" and "the service is correct."'
      ],
      objectives: [
        'Restore a namespace-scoped backup into staging and verify the workload',
        'Check object and data integrity, not just pod phase',
        'Recognize a partial restore and refuse to call it done'
      ],
      keyIdeas: [
        { title: 'Restore and verify are two steps', body: 'Object counts, checksums, readiness, and a smoke request. The command output is only the first step.' },
        { title: 'A restore can carry the bug', body: 'If the source config was broken, a faithful restore reproduces the incident. Fix the input, then restore.' }
      ],
      artifact: {
        title: 'Restore verification evidence',
        language: 'text',
        code: `source restore point: rp-002
target: staging-usw2 / payments
objects expected: 412   restored: 412
pvc expected: 1         bound: 1
checksum: sha256:7f2c... matches source
pods ready: ledger-worker 2/2, payment-gateway 3/3
smoke: POST /v1/ledger/health -> 200
verdict: PASS, RPO 28m, RTO 41m`,
        caption: 'This is the artifact a reviewer accepts. It names the source, the target, the counts, and the smoke test.'
      }
    },
    lab: {
      brief: 'Restore the payments namespace from rp-002 into staging, then verify the workload and data evidence. This is the module lab; treat the restore as production even though the target is staging.',
      context: { clusterId: 'staging-usw2', namespace: 'payments' },
      steps: [
        { text: 'Confirm the restore point and its scope.', command: 'vela backup list' },
        { text: 'Restore the payments namespace into staging.', command: 'vela backup restore rp-002 --namespace payments --target staging-usw2' },
        { text: 'Verify the restored workload and its volumes.', command: 'kubectl get pods -n payments -o wide' }
      ],
      checks: [
        { id: 'm11-l6-c1', label: 'Restore payments from rp-002', type: 'command', pattern: 'vela backup restore rp-002' },
        { id: 'm11-l6-c2', label: 'Verify the restored payments workload', type: 'command', pattern: 'kubectl get pods -n payments' }
      ],
      hints: [
        'Read the restore point scope before restoring. rp-002 covers payments and checkout.',
        'Restore into staging first. The target is part of the test.',
        'After the restore, check both pods and PVCs. A running pod without its data is not recovery.'
      ],
      solution: [
        'vela backup list',
        'vela backup verify rp-002',
        'vela backup restore rp-002 --namespace payments --target staging-usw2',
        'kubectl get pods -n payments -o wide',
        'kubectl get pvc -n payments'
      ],
      debrief: 'You restored a namespace and verified the workload instead of trusting the exit code. The RPO is the age of the restore point; the RTO is the time you spent. Write both into the incident record, because the next drill will ask for them.'
    },
    quiz: {
      question: 'A restore command succeeds, pods are Running, but the ledger row count is short. What is the correct status?',
      options: [
        'Failed restore; delete the namespace and start over',
        'Successful restore with a minor reporting delay',
        'Partial restore; the data is not verified and the incident is not closed',
        'Successful restore; running pods are the success criterion'
      ],
      answer: 2,
      explanation: 'Pod readiness is not data integrity. A short object or row count means the restore is partial and the service is not proven correct.'
    }
  },
  'm12-l1': {
    id: 'm12-l1',
    read: {
      lede: 'A namespace is a boundary for names, quotas, and policy. It is not a security boundary by itself.',
      body: [
        'Namespaces separate object names, RBAC scope, resource quotas, and NetworkPolicy selection. They do not isolate the kernel, the node, or the container runtime. Two namespaces on the same node share the kernel and can be affected by the same noisy neighbour. A namespace is a tenancy boundary only when you add RBAC, quotas, network policy, and admission control around it.',
        'The leak points are predictable: cluster-scoped resources, shared service accounts, permissive RoleBindings, hostPath volumes, and node-level access. A team with `cluster-admin` in one namespace can usually get more. A pod with a mounted service account token can call the API as that identity. Check the boundary from the outside in: who can create pods, what can those pods reach, and what can they mount.'
      ],
      objectives: [
        'Read namespace labels, quotas, and RBAC from the API',
        'Explain what a namespace does and does not isolate',
        'Identify cluster-scoped leak points in a multi-tenant design'
      ],
      keyIdeas: [
        { title: 'Namespace is an API scope', body: 'It partitions names, quotas, and policy. It does not create a kernel or network boundary on its own.' },
        { title: 'Tenancy is layered', body: 'RBAC, quota, NetworkPolicy, admission, and node isolation together. Any one missing changes the answer.' }
      ],
      artifact: {
        title: 'Namespace tenancy checklist',
        language: 'yaml',
        code: `apiVersion: v1
kind: Namespace
metadata:
  name: payments
  labels:
    team: payments
    environment: production
    pod-security.kubernetes.io/enforce: restricted
---
# plus:
# ResourceQuota in payments
# LimitRange in payments
# default-deny NetworkPolicy in payments
# RoleBinding scoped to the team group`,
        caption: 'The namespace object is the easy part. The quota, policy, and binding around it are what make it a boundary.'
      }
    },
    lab: {
      brief: 'Inspect the payments namespace as a tenant: its labels, quota, and what the current identity is allowed to do. Then decide whether the boundary is more than a name.',
      context: { clusterId: 'prod-use1', namespace: 'payments' },
      steps: [
        { text: 'List namespaces with their labels.', command: 'kubectl get namespaces --show-labels' },
        { text: 'Read the payments namespace quota and usage.', command: 'kubectl describe namespace payments' },
        { text: 'Check whether you can create pods in the namespace.', command: 'kubectl auth can-i create pods -n payments' }
      ],
      checks: [
        { id: 'm12-l1-c1', label: 'Read the payments namespace quota', type: 'command', pattern: 'kubectl describe namespace payments' },
        { id: 'm12-l1-c2', label: 'Check pod creation permission', type: 'command', pattern: 'kubectl auth can-i create pods -n payments' }
      ],
      hints: [
        'Namespace labels are often used by admission policy. They are part of the boundary.',
        'Quota usage is the tenant bill and the blast-radius limit at the same time.',
        '`auth can-i` answers as the current identity. That may not be the app service account.'
      ],
      solution: [
        'kubectl get namespaces --show-labels',
        'kubectl describe namespace payments',
        'kubectl auth can-i create pods -n payments',
        'kubectl describe namespace payments'
      ],
      debrief: 'You read the boundary from three angles: naming, quota, and permission. A namespace without those is a folder. The next lesson goes deeper into the permission layer, where most tenancy bugs actually live.'
    },
    quiz: {
      question: 'Two teams share a node in different namespaces. Which resource is still shared?',
      options: [
        'The kernel and node-level resources',
        'The namespace-scoped ConfigMaps',
        'The namespace-scoped Service names',
        'The namespace-scoped RBAC bindings'
      ],
      answer: 0,
      explanation: 'Namespaces do not partition the kernel or node. CPU, memory, disk, and kernel vulnerabilities remain shared across tenants on the same node.'
    }
  },
  'm12-l2': {
    id: 'm12-l2',
    read: {
      lede: 'RBAC is three nouns and a verb. Get the scope wrong and the noun does not matter.',
      body: [
        'A Role is a set of rules in a namespace. A ClusterRole is cluster-scoped. A RoleBinding grants a Role to a subject in one namespace; a ClusterRoleBinding grants cluster-wide. A ServiceAccount is an identity for a pod. The API server authorizes each request against these bindings. Most privilege bugs are scope bugs: a RoleBinding to a ClusterRole with `*` verbs, or a service account token mounted into a pod that does not need the API.',
        'Least privilege is not a one-time review. It is a habit of granting the narrowest verb, resource, and namespace, then checking what the workload actually calls. `kubectl auth can-i --list` shows the effective rules for the current identity. `auth can-i <verb> <resource>` answers one question. Use both before you add a permission, and use them during an incident before you assume an app is allowed to do something.'
      ],
      objectives: [
        'Read effective permissions with `auth can-i --list`',
        'Distinguish RoleBinding scope from ClusterRoleBinding scope',
        'Identify a service account that has more access than its workload needs'
      ],
      keyIdeas: [
        { title: 'Binding scope decides reach', body: 'A ClusterRole bound with a RoleBinding is still namespace-scoped. The binding, not the role, sets the blast radius.' },
        { title: 'Service account tokens are credentials', body: 'A mounted token lets a pod act as that identity. Do not mount one into a workload that never calls the API.' }
      ],
      artifact: {
        title: 'Namespace-scoped RoleBinding',
        language: 'yaml',
        code: `apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: checkout-deployer
  namespace: checkout
subjects:
  - kind: ServiceAccount
    name: checkout-ci
    namespace: checkout
roleRef:
  kind: ClusterRole
  name: edit
  apiGroup: rbac.authorization.k8s.io`,
        caption: 'The `edit` ClusterRole is broad, but this binding limits it to the checkout namespace. Scope is the control that matters here.'
      }
    },
    lab: {
      brief: 'Audit the checkout namespace permissions: list service accounts, read the effective rules for the current identity, and check whether it can delete Deployments.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Read the service account used by the checkout pods.', command: 'kubectl get pods -n checkout -o yaml' },
        { text: 'Read the effective permissions for the current identity.', command: 'kubectl auth can-i --list -n checkout' },
        { text: 'Ask one specific least-privilege question.', command: 'kubectl auth can-i delete deployments -n checkout' }
      ],
      checks: [
        { id: 'm12-l2-c1', label: 'List effective permissions in checkout', type: 'command', pattern: 'kubectl auth can-i --list' },
        { id: 'm12-l2-c2', label: 'Read the pods and their service accounts', type: 'command', pattern: 'kubectl get pods -n checkout -o yaml' }
      ],
      hints: [
        '`auth can-i --list` is the readable summary. It includes wildcard rules.',
        'A service account with no binding has no useful permissions by default.',
        'The question is not "can I?" but "should this identity be able to?"'
      ],
      solution: [
        'kubectl get pods -n checkout -o yaml',
        'kubectl auth can-i --list -n checkout',
        'kubectl auth can-i delete deployments -n checkout',
        'kubectl auth can-i delete deployments -n checkout'
      ],
      debrief: 'You looked at permissions as data, not as a feeling. The dangerous findings are usually wildcards and cluster-scoped bindings, not a missing permission. The next lesson moves up the supply chain, where the image itself is the attack surface.'
    },
    quiz: {
      question: 'A ClusterRole with broad permissions is bound with a RoleBinding in one namespace. What is the effective scope?',
      options: [
        'The whole cluster, because the role is cluster-scoped',
        'Only the kube-system namespace',
        'No permissions, because ClusterRoles cannot be bound with RoleBindings',
        'Only that namespace, because the binding limits the reach'
      ],
      answer: 3,
      explanation: 'The binding determines scope. A RoleBinding references the ClusterRole but grants its rules only within the binding namespace.'
    }
  },
  'm12-l3': {
    id: 'm12-l3',
    read: {
      lede: 'Admission control is where policy stops being a suggestion.',
      body: [
        'The supply chain is build, scan, sign, push, admit, run. A scan that nobody enforces is a report. Admission control is the enforcement point: a webhook or policy engine can reject an image by digest, require a signature, block `latest`, or deny privileged pods. The policy has to be precise enough to allow the platform itself, or you will lock out the controllers.',
        'Provenance answers where the image came from. A signature proves the artifact was signed by a key; it does not prove the code is safe. An SBOM proves what is inside; it does not prove the build was clean. Together they let you answer "can I trust this artifact?" with evidence. Start with one enforceable rule, roll it out in audit mode, then enforce. A policy that breaks the next deploy without warning is a self-inflicted outage.'
      ],
      objectives: [
        'Explain the build-scan-sign-admit-run chain',
        'Read image labels and scan status as supply-chain evidence',
        'Roll out an admission rule in audit mode before enforcing'
      ],
      keyIdeas: [
        { title: 'Policy must be enforced to matter', body: 'A scan dashboard is advisory. Admission is the control that prevents a bad artifact from running.' },
        { title: 'Audit before enforce', body: 'Run the rule in warning mode, see what breaks, then enforce. Surprise admission is an outage with a compliance excuse.' }
      ],
      artifact: {
        title: 'Admission policy intent',
        language: 'yaml',
        code: `apiVersion: policy.vela.io/v1
kind: ImagePolicy
metadata:
  name: require-signed-digest
spec:
  scope:
    namespaces: [checkout, payments, identity]
  rules:
    - reject: "tag == latest"
    - require: "signature.verified == true"
    - require: "scan.critical == 0"
  mode: audit   # then enforce
  exempt:
    - namespace: kube-system`,
        caption: 'Audit mode first. The exempt list is not a loophole; it is what keeps the control plane running while you enforce.'
      }
    },
    lab: {
      brief: 'Inspect the identity API image and its deployment for supply-chain evidence: runtime images, labels, scan context, and the running pods.',
      context: { clusterId: 'prod-use1', namespace: 'identity' },
      steps: [
        { text: 'List the images the runtime knows about.', command: 'crictl images' },
        { text: 'Describe the identity API Deployment and its image reference.', command: 'kubectl describe deployment identity-api -n identity' },
        { text: 'Read the image labels for build and source metadata.', command: `docker inspect --format '{{json .Config.Labels}}' vela/identity-api:v2.21.0` }
      ],
      checks: [
        { id: 'm12-l3-c1', label: 'List runtime images', type: 'command', pattern: 'crictl images' },
        { id: 'm12-l3-c2', label: 'Describe the identity API Deployment', type: 'command', pattern: 'kubectl describe deployment identity-api' }
      ],
      hints: [
        '`crictl images` shows what the node actually has, not what the registry offers.',
        'The Deployment image reference is the policy input. A tag is not a digest.',
        'Labels are sparse; absence of provenance metadata is itself a finding.'
      ],
      solution: [
        'crictl images',
        'kubectl describe deployment identity-api -n identity',
        `docker inspect --format '{{json .Config.Labels}}' vela/identity-api:v2.21.0`,
        'kubectl get pods -n identity'
      ],
      debrief: 'You collected the evidence an admission policy would evaluate. The gap between "we scan images" and "we block bad images" is the enforcement point. Next we zoom out to regions, where a single cluster failure is a capacity and routing problem.'
    },
    quiz: {
      question: 'What does an admission policy add over an image scanner?',
      options: [
        'It replaces the need for RBAC',
        'It guarantees the image has no vulnerabilities',
        'It can reject a noncompliant image before it runs',
        'It patches the image automatically'
      ],
      answer: 2,
      explanation: 'Scanning produces findings; admission enforces them at the API boundary. It is prevention, not detection, and it does not make an image vulnerability-free.'
    }
  },
  'm12-l4': {
    id: 'm12-l4',
    read: {
      lede: 'A region is a failure domain with a latency bill attached.',
      body: [
        'Multi-region design is a set of tradeoffs: active-active for latency and capacity, active-passive for simplicity and cost, or a read-local/write-primary split. Each choice changes the failover procedure, the data consistency model, and the blast radius of a bad deploy. A region that has never taken production traffic is not a standby; it is an assumption.',
        'Failover is a routing decision plus a capacity check. Shift traffic only if the target region can absorb it, and verify the data layer is current enough for the RPO. A DNS or load-balancer switch is fast; the database promotion is not. The order matters: confirm capacity, confirm data, shift a small slice, watch errors, then complete. A failover that ignores capacity turns one region outage into two.'
      ],
      objectives: [
        'Compare active-active and active-passive failover tradeoffs',
        'Check target-region capacity before shifting traffic',
        'Sequence a failover with data and capacity verification'
      ],
      keyIdeas: [
        { title: 'Standby is not free', body: 'An untested region has unknown capacity and unknown data lag. Test it before you need it.' },
        { title: 'Order the failover', body: 'Capacity, data, partial traffic, observation, completion. Skipping the observation step is how both regions fail.' }
      ],
      artifact: {
        title: 'Region failover readiness',
        language: 'text',
        code: `region        role        nodes  cpu free  data lag  tested
prod-use1     active      8      18%       0s        yes
prod-euw1     active      6      12%       2s        yes
prod-apse1    active      5       4%       1s        no (capacity)
edge-gru      edge        3      31%       n/a       yes

failover target: prod-euw1
preflight: capacity yes, lag 2s, PDB ok
sequence: 5% -> 25% -> 100%, observe 10m per step`,
        caption: 'The capacity column is why prod-apse1 is not a valid target today. Failover planning is capacity planning with a deadline.'
      }
    },
    lab: {
      brief: 'Inspect the contexts and the candidate failover region. Check its nodes and workload capacity before you would shift traffic to it.',
      context: { clusterId: 'prod-apse1', namespace: 'payments' },
      steps: [
        { text: 'List the available cluster contexts.', command: 'kubectl config get-contexts' },
        { text: 'Switch to the candidate region.', command: 'kubectl config use-context prod-apse1' },
        { text: 'Check node health and current usage in that region.', command: 'kubectl get nodes' }
      ],
      checks: [
        { id: 'm12-l4-c1', label: 'Switch to the candidate region context', type: 'command', pattern: 'kubectl config use-context prod-apse1' },
        { id: 'm12-l4-c2', label: 'Check candidate region node health', type: 'command', pattern: 'kubectl get nodes' }
      ],
      hints: [
        'Context names are cluster identities. Confirm before every command.',
        'A NotReady node in the target region reduces the capacity you are failing over to.',
        'Check usage as well as node count. A ready node can still be full.'
      ],
      solution: [
        'kubectl config get-contexts',
        'kubectl config use-context prod-apse1',
        'kubectl get nodes',
        'kubectl top nodes',
        'kubectl get pods -n payments -o wide'
      ],
      debrief: 'You checked the destination before moving traffic. That is the difference between failover and a second incident. The next lesson is the written artifact that makes all of this repeatable for someone else.'
    },
    quiz: {
      question: 'Before shifting production traffic to a standby region, what must you verify?',
      options: [
        'The target has no NetworkPolicies',
        'The target has enough ready capacity and the data is within RPO',
        'The target has the same node count as the primary',
        'The target uses the same container images'
      ],
      answer: 1,
      explanation: 'Failover moves load and data dependency. Without capacity and data currency, the standby becomes a second outage with better branding.'
    }
  },
  'm12-l5': {
    id: 'm12-l5',
    read: {
      lede: 'A runbook is a decision tree, not a transcript. A postmortem is a learning document, not a courtroom.',
      body: [
        'A good runbook says what symptom you are looking at, what to check first, what a good result looks like, and when to escalate. It links to the dashboards and commands but does not paste a blind script. The reader is tired and under pressure; the runbook should reduce the number of decisions, not add prose. If a step can destroy data, say so before the command, not after.',
        'A blameless postmortem names the contributing factors, the detection gap, and the systemic fix. It does not stop at "human error"; that is where the investigation starts. Change management closes the loop: the fix has an owner, a date, and a test. The postmortem is done when another operator can read it and prevent the same class of failure, not when the meeting ends.'
      ],
      objectives: [
        'Write a runbook with symptom, checks, stop conditions, and escalation',
        'Draft a postmortem with contributing factors and systemic fixes',
        'Connect a change record to the evidence an operator needs'
      ],
      keyIdeas: [
        { title: 'Runbooks reduce decisions', body: 'Specific checks and clear stop conditions. If a step is destructive, label it before the command.' },
        { title: 'Blameless is not accountability-free', body: 'It removes blame from individuals so the system can be examined. The fixes still need owners and dates.' }
      ],
      artifact: {
        title: 'Checkout rollback runbook excerpt',
        language: 'text',
        code: `SYMPTOM  checkout 5xx after a deploy, canary paused
CHECK    1. kubectl rollout history deployment/checkout-api -n checkout
         2. compare current image with last known-good revision
         3. check endpoints and ingress errors
DECIDE   bad image/schema-safe -> rollback
         schema change -> escalate to payments + data owners
STOP     do not rollback past a migration without approval
VERIFY   image tag, pods ready, 5xx below 1%, logs normal
ESCALATE @checkout-oncall -> @platform-oncall after 15m`,
        caption: 'The stop condition is the most valuable line. It prevents the rollback that makes a schema incident worse.'
      }
    },
    lab: {
      brief: 'Collect the evidence for a checkout rollback runbook: revision history and a timeline of recent events. Then write the runbook file under /home/sre/labs/runbooks and confirm it contains the stop condition.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Read the revision history and current image.', command: 'kubectl rollout history deployment/checkout-api -n checkout' },
        { text: 'Read the recent event timeline.', command: 'kubectl get events -n checkout --sort-by=.lastTimestamp' },
        { text: 'Write and inspect the runbook stop condition.', command: 'grep -n "STOP" /home/sre/labs/runbooks/checkout-rollback.md' }
      ],
      checks: [
        { id: 'm12-l5-c1', label: 'Read the checkout event timeline', type: 'command', pattern: 'kubectl get events -n checkout' },
        { id: 'm12-l5-c2', label: 'Confirm the runbook stop condition', type: 'command', pattern: 'grep -n .*checkout-rollback' }
      ],
      hints: [
        'Write the runbook from the evidence you just read, not from memory.',
        'A runbook without a stop condition will eventually be followed into a worse incident.',
        'The grep is proof the file exists and contains the decision point.'
      ],
      solution: [
        'kubectl rollout history deployment/checkout-api -n checkout',
        'kubectl get events -n checkout --sort-by=.lastTimestamp',
        `cat > /home/sre/labs/runbooks/checkout-rollback.md <<'EOF'
SYMPTOM checkout 5xx after deploy
CHECK rollout history and endpoints
STOP do not rollback past a schema migration
VERIFY image tag, pods ready, 5xx below 1%
EOF`,
        'grep -n "STOP" /home/sre/labs/runbooks/checkout-rollback.md'
      ],
      debrief: 'You turned incident evidence into a document another operator can use. The stop condition is what makes it a runbook rather than a wish. The final lesson is a full-shift rehearsal, which is the closest thing to the job this path offers.'
    },
    quiz: {
      question: 'What makes a runbook safer than a copied command list?',
      options: [
        'It is longer and more detailed',
        'It includes every possible command for the service',
        'It is written by the most senior engineer',
        'It includes symptoms, stop conditions, and escalation, not just commands'
      ],
      answer: 3,
      explanation: 'A command list can be followed into a worse state. A runbook gives the operator the decision points, the evidence to check, and the conditions to stop and escalate.'
    }
  },
  'm12-l6': {
    id: 'm12-l6',
    read: {
      lede: 'A full shift is not a list of commands. It is a sequence of decisions with evidence.',
      body: [
        'The capstone shift combines everything: a health check across clusters, an incident triage, a rollout decision, a backup posture review, and a written handoff. The hard part is not any single command. It is knowing which signal to trust, what to do first, and when to stop. A platform operator who can run the commands but cannot order the work is still a liability.',
        'This rehearsal gives you one pass through that sequence. Start with the platform state, not with the loudest alert. Then check the incident surface, the release surface, and the recovery surface. Write down what you would hand to the next on-call, including the thing you did not finish. That handoff note is the artifact that proves you can operate, not just execute.'
      ],
      objectives: [
        'Run a structured platform state check across clusters',
        'Order incident, release, and recovery checks in one shift',
        'Write a handoff note with evidence and open risks'
      ],
      keyIdeas: [
        { title: 'Order beats speed', body: 'A fast responder who checks the wrong surface first makes the incident longer. Triage the shared dependencies.' },
        { title: 'The handoff is the artifact', body: 'What is healthy, what is degraded, what changed, what is unfinished. That is the shift.' }
      ],
      artifact: {
        title: 'Shift handoff note',
        language: 'text',
        code: `SHIFT 2026-12-02 02:14Z
healthy: prod-use1 api 42ms, staging, edge
degraded: prod-euw1 controller, prod-apse1 node 5 NotReady
active: checkout crashloop staging, search IndexPull prod-use1
release: checkout canary paused at 25%, no promote
recovery: prod-euw1 etcd 26h old, RPO breach
next: fix etcd schedule, verify canary rollback, drain node
open: no postmortem yet for checkout config incident`,
        caption: 'This note is what the next operator needs. It is also the evidence that you understood the whole board, not one alert.'
      }
    },
    lab: {
      brief: 'Run a full shift rehearsal: inspect platform pods and nodes, check the restore-point posture, and read the checkout revision state. Then write your handoff summary.',
      context: { clusterId: 'prod-use1', namespace: 'checkout' },
      steps: [
        { text: 'Read the platform workload state across namespaces.', command: 'kubectl get pods -A' },
        { text: 'Check cluster node health.', command: 'kubectl get nodes' },
        { text: 'Review the recovery posture.', command: 'vela backup list' }
      ],
      checks: [
        { id: 'm12-l6-c1', label: 'Read platform pods across namespaces', type: 'command', pattern: 'kubectl get pods -A' },
        { id: 'm12-l6-c2', label: 'Review platform restore points', type: 'command', pattern: 'vela backup list' }
      ],
      hints: [
        'Start broad: pods across namespaces, then nodes, then recovery. Do not start with the loudest alert.',
        'A degraded node and a stale backup are both shift risks, even if neither is paging.',
        'Write the handoff with what is unfinished. That is the part the next shift needs most.'
      ],
      solution: [
        'kubectl get pods -A',
        'kubectl get nodes',
        'vela backup list',
        'kubectl rollout history deployment/checkout-api -n checkout',
        'kubectl get events -A --sort-by=.lastTimestamp'
      ],
      debrief: 'You ran the board in an order that surfaces shared risk first. That is the operating habit the last 11 modules were building toward. The capstone is the same sequence with higher stakes and a written postmortem; the terminal commands are the easy part.'
    },
    quiz: {
      question: 'What is the first thing to review at the start of a platform shift?',
      options: [
        'Broad platform state: workload health, node conditions, and recovery posture',
        'The oldest unread alert in the queue',
        'The most recent commit in the repository',
        'The container image sizes in the registry'
      ],
      answer: 0,
      explanation: 'A broad state check surfaces shared risk and degraded-but-not-paging conditions. Starting from one alert narrows your attention before you know the board.'
    }
  }
};
export default LESSONS_CONTENT;
