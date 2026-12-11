<div align="center">

# Dark Mode for Linux

**Alternância automática entre os temas claro e escuro no Linux Mint Cinnamon.**

[![Cinnamon](https://img.shields.io/badge/Cinnamon-6.x-4A86CF?style=for-the-badge&logo=linuxmint&logoColor=white)](https://github.com/linuxmint/cinnamon)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue?style=for-the-badge)](LICENSE)
[![Downloads](https://img.shields.io/github/downloads/pbzin/darkmodeforlinux/total?style=for-the-badge&label=downloads)](https://github.com/pbzin/darkmodeforlinux/releases)
[![Visitas](https://hits.sh/github.com/pbzin/darkmodeforlinux.svg?style=for-the-badge&label=visitas)](https://hits.sh/github.com/pbzin/darkmodeforlinux/)

</div>

Configure um horário para iniciar o modo claro e outro para iniciar o modo escuro. O applet aplica os temas do Cinnamon/GTK e atualiza a preferência de cores do sistema, que pode ser seguida por aplicativos compatíveis, incluindo extensões como o Dark Reader.

## O que ele faz

- Alterna automaticamente nos horários configurados, sem ficar verificando em intervalos curtos.
- Permite escolher separadamente os temas claro e escuro instalados.
- Atualiza `org.gnome.desktop.interface color-scheme` para `prefer-light` ou `prefer-dark`.
- Mostra o modo ativo no painel e oferece **Aplicar tema do horário atual** no menu.
- Aplica o modo correspondente ao horário atual quando o Cinnamon carrega.

## Instalar pelo arquivo do release

1. Baixe `darkmodeforlinux-applet.zip` na página [Releases](https://github.com/pbzin/darkmodeforlinux/releases/latest).
2. Extraia a pasta `pbzin-theme-scheduler@local` para `~/.local/share/cinnamon/applets/`.
3. Abra **Configurações do sistema → Applets**, encontre **Dark Mode for Linux** e adicione ao painel.
4. Abra as preferências do applet e escolha os horários e nomes dos temas.

Também é possível instalar pelo terminal:

```bash
mkdir -p ~/.local/share/cinnamon/applets
unzip darkmodeforlinux-applet.zip -d ~/.local/share/cinnamon/applets
```

Depois, adicione o applet pelo gerenciador de Applets do Cinnamon. Para atualizar, extraia o ZIP novamente sobre a pasta existente e reinicie o Cinnamon ou encerre e inicie a sessão.

## Configuração

Os padrões são **07:00 para claro** (`Mint-Y`) e **19:00 para escuro** (`Mint-Y-Dark`). Os nomes precisam corresponder a temas instalados no sistema. Se os seus temas tiverem outros nomes, altere-os nas preferências.

Exemplo: claro às 08:00 e escuro às 17:00 significa claro entre 08:00 e 16:59 e escuro de 17:00 até 07:59, inclusive durante a virada da meia-noite.

A opção **Ativar troca automática** pode pausar ou retomar a agenda. O item **Aplicar tema do horário atual** reaplica imediatamente o modo previsto para a hora atual.

## Requisitos

- Linux Mint com Cinnamon (ou ambiente Cinnamon compatível).
- Os temas escolhidos já instalados.
- `gsettings` e os esquemas `org.cinnamon.desktop.interface`, `org.cinnamon.theme` e `org.gnome.desktop.interface` disponíveis.

A preferência `color-scheme` só afeta aplicativos que respeitam a preferência de esquema de cores do desktop. Ela não força todos os sites ou programas a mudarem de aparência.

## Desenvolvimento

O applet não requer etapa de compilação. Para testar uma cópia local, coloque os arquivos `applet.js`, `metadata.json` e `settings-schema.json` dentro da pasta UUID em `~/.local/share/cinnamon/applets/` e reinicie o Cinnamon.

## Remover

Remova o applet do painel e apague a pasta:

```bash
rm -r ~/.local/share/cinnamon/applets/pbzin-theme-scheduler@local
```

## Problemas e sugestões

Abra uma [issue](https://github.com/pbzin/darkmodeforlinux/issues) com a versão do Cinnamon, os horários/temas escolhidos e a mensagem relevante do Looking Glass (`Alt`+`F2`, digite `lg`).

## Licença

GPL-3.0. Consulte [LICENSE](LICENSE).

## Editar os horários

Clique no campo do horário e digite diretamente, por exemplo `08:30` (formato de 24 horas). Se o valor não for válido, a agenda pausa até o horário ser corrigido.
