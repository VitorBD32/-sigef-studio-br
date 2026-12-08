# Guia de Publicação: GitHub, AWS Agent Toolkit (`aws-amplify`) e AWS Amplify

## 1. Instalar Pré-requisitos no Ubuntu 24.04 (caso ainda não estejam no WSL)
```bash
# Node.js 22+ (pré-requisito do AWS Agent Toolkit)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# AWS CLI v2
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip && sudo ./aws/install

# GitHub CLI
sudo apt-get install -y gh
```

## 2. Autenticar no GitHub e Enviar o Repositório (`VitorBD32`)
```bash
gh auth login
gh repo create VitorBD32/sigef-studio-br --public --source=. --remote=origin --push
```

## 3. Instalar e Usar a Skill `aws-amplify` no AWS Agent Toolkit (Requisito Obrigatório)
```bash
aws configure   # ou aws login
aws agent-toolkit add-skill --skill-name aws-amplify
```
> **Importante:** Guarde um print ou log do comando `aws agent-toolkit add-skill --skill-name aws-amplify` e da implantação como **prova** exigida pelas regras do hackathon.

## 4. Implantar no AWS Amplify Hosting (Free Tier)
1. No console do **AWS Amplify** (ou via Agent Toolkit), conecte o repositório `https://github.com/VitorBD32/sigef-studio-br`.
2. O Amplify detectará automaticamente o arquivo [amplify.yml](../amplify.yml) na raiz.
3. Após o build (`bundle exec jekyll build` -> `_site`), você receberá a URL pública `https://main.<app-id>.amplifyapp.com`.
