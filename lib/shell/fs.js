const manifests = {
  'checkout-api.yaml': `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-api
  namespace: checkout
  labels:
    app: checkout-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: checkout-api
  template:
    metadata:
      labels:
        app: checkout-api
    spec:
      containers:
        - name: checkout-api
          image: vela/checkout-api:v2.14.1
          ports:
            - containerPort: 8080
          env:
            - name: CHECKOUT_MODE
              value: strict
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
`,
  'payment-gateway.yaml': `apiVersion: apps/v1
kind: Deployment
metadata:
  name: payment-gateway
  namespace: payments
spec:
  replicas: 2
  selector:
    matchLabels:
      app: payment-gateway
  template:
    metadata:
      labels:
        app: payment-gateway
    spec:
      containers:
        - name: payment-gateway
          image: vela/payment-gateway:v3.2.7
          resources:
            requests:
              cpu: 300m
              memory: 384Mi
`,
  'namespace-demo.yaml': `apiVersion: v1
kind: Namespace
metadata:
  name: demo
  labels:
    team: platform
`,
  'demo-service.yaml': `apiVersion: v1
kind: Service
metadata:
  name: checkout-api
  namespace: checkout
spec:
  selector:
    app: checkout-api
  ports:
    - port: 80
      targetPort: 8080
`,
};

const labFiles = {
  '/home/sre/labs/api/Dockerfile': `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
USER node
EXPOSE 8080
CMD ["node", "server.js"]
`,
  '/home/sre/labs/api/Dockerfile.single': `FROM node:20-alpine
WORKDIR /app
COPY . .
RUN npm install --omit=dev
USER node
EXPOSE 8080
CMD ["node", "server.js"]
`,
  '/home/sre/labs/api/package.json': `{ "name": "demo-api", "version": "1.0.0", "private": true, "dependencies": { "express": "^4.21.0" } }
`,
  '/home/sre/labs/api/server.js': `const express = require('express');
const app = express();
const mode = process.env.LOG_LEVEL || 'info';
app.get('/healthz', (req, res) => res.json({ status: 'ok', mode }));
app.get('/v1/demo', (req, res) => res.json({ ok: true, pid: process.pid }));
app.listen(8080, () => console.log('demo-api listening on :8080'));
`,
  '/home/sre/labs/data/proof.txt': `PVC proof file
written by the stateful lab
do not delete this file
`,
  '/home/sre/labs/runbooks/checkout-rollback.md': `# Checkout rollback runbook

STOP: confirm the bad revision before rolling back.
STOP: verify the previous image does not require a schema migration.

1. kubectl rollout history deployment/checkout-api -n checkout
2. kubectl -n checkout rollout undo deployment/checkout-api --to-revision=3
3. kubectl -n checkout rollout status deployment/checkout-api
4. check 5xx, p99, and pod readiness for 10 minutes
`,
  '/home/sre/labs/manifests/session-store.yaml': `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: session-store
  namespace: identity
spec:
  serviceName: session-store
  replicas: 2
  selector:
    matchLabels:
      app: session-store
  template:
    metadata:
      labels:
        app: session-store
    spec:
      containers:
        - name: session-store
          image: vela/session-cache:v7.2.1
          ports:
            - containerPort: 6379
          resources:
            requests:
              cpu: 250m
              memory: 1Gi
`,
  '/home/sre/labs/manifests/analytics-data-pvc.yaml': `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: analytics-data
  namespace: data
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 500Gi
  storageClassName: gp3
`,
  '/home/sre/labs/manifests/checkout-canary.yaml': `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-canary
  namespace: checkout
  labels:
    app: checkout-api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: checkout-api
  template:
    metadata:
      labels:
        app: checkout-api
        track: canary
    spec:
      containers:
        - name: checkout-api
          image: vela/checkout-api:v2.15.0
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 250m
              memory: 256Mi
`,
  '/home/sre/labs/manifests/payment-gateway-pdb.yaml': `apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: payment-gateway
  namespace: payments
spec:
  minAvailable: 3
  selector:
    matchLabels:
      app: payment-gateway
`,
  '/home/sre/labs/manifests/checkout-config.yaml': `apiVersion: v1
kind: ConfigMap
metadata:
  name: checkout-config
  namespace: checkout
data:
  CHECKOUT_MODE: strict
  LOG_LEVEL: info
`,
  '/home/sre/labs/manifests/checkout-ingress.yaml': `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: checkout
  namespace: checkout
spec:
  ingressClassName: nginx
  tls:
    - hosts:
        - checkout.vela.systems
      secretName: checkout-tls
  rules:
    - host: checkout.vela.systems
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: checkout-api
                port:
                  number: 80
`,
  '/home/sre/labs/netpol-deny-egress.yaml': `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: deny-egress
  namespace: checkout
spec:
  podSelector: {}
  policyTypes:
    - Egress
  egress: []
`,
  '/home/sre/labs/manifests/checkout-default-deny.yaml': `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: checkout
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress
`,
  '/home/sre/labs/manifests/checkout-allow-dns.yaml': `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: checkout
spec:
  podSelector: {}
  policyTypes:
    - Egress
  egress:
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
      ports:
        - protocol: UDP
          port: 53
`,
};

const files = {
  '/home/sre/README.txt': `STEVEDORE operator workstation
=============================
You are in a simulated cluster. Nothing here touches a real host.

Useful first commands:
  kubectl config current-context
  kubectl get nodes
  kubectl get pods -A
  kubectl get deployments -n checkout
  kubectl logs deployment/checkout-api -n checkout
  docker ps
  help

Manifests live in ~/manifests.
`,
  '/home/sre/Dockerfile': `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 8080
CMD ["node", "server.js"]
`,
  '/home/sre/.kube/config': `apiVersion: v1
kind: Config
current-context: prod-use1
contexts:
  - name: prod-use1
    context:
      cluster: prod-use1
      namespace: checkout
  - name: prod-euw1
    context:
      cluster: prod-euw1
      namespace: checkout
  - name: staging-usw2
    context:
      cluster: staging-usw2
      namespace: checkout
  - name: edge-gru
    context:
      cluster: edge-gru
      namespace: edge
`,
  '/etc/kubernetes/manifests/etcd.yaml': `apiVersion: v1
kind: Pod
metadata:
  name: etcd-prod-use1
  namespace: kube-system
spec:
  containers:
    - name: etcd
      image: registry.k8s.io/etcd:3.5.15-0
      command:
        - etcd
        - --advertise-client-urls=https://10.42.0.1:2379
`,
};

export const DIRS = ['/home', '/home/sre', '/home/sre/manifests', '/home/sre/labs', '/home/sre/labs/api', '/home/sre/labs/manifests', '/home/sre/labs/data', '/home/sre/labs/runbooks', '/home/sre/.kube', '/etc', '/etc/kubernetes', '/etc/kubernetes/manifests', '/var/log'];

export function initialFS() {
  const fs = {};
  for (const d of DIRS) fs[d] = { type: 'dir' };
  for (const [name, content] of Object.entries(manifests)) {
    fs[`/home/sre/manifests/${name}`] = { type: 'file', content };
  }
  for (const [path, content] of Object.entries(files)) {
    fs[path] = { type: 'file', content };
  }
  for (const [path, content] of Object.entries(labFiles)) {
    fs[path] = { type: 'file', content };
  }
  return fs;
}

export function normalizePath(path, cwd = '/home/sre') {
  if (!path) return cwd;
  const base = path.startsWith('/') ? [] : cwd.split('/').filter(Boolean);
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') base.pop();
    else base.push(part);
  }
  return `/${base.join('/')}`;
}

export function parentPath(path) {
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return `/${parts.join('/')}` || '/';
}

export function writeFile(fs, path, content) {
  fs[path] = { type: 'file', content };
  const parent = parentPath(path);
  if (!fs[parent]) fs[parent] = { type: 'dir' };
}

export function listDir(fs, path) {
  const prefix = path === '/' ? '/' : `${path}/`;
  return Object.keys(fs)
    .filter((p) => p !== path && p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
    .sort();
}
