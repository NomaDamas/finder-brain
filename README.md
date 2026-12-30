# Finder brain

Your files and your AI chats as a sunflower that turns into a brain, or as a blue brain that turns into DNA, a black hole, a galaxy and a globe. Ask a question and what matches it lights up.

It draws what [Dazzi](https://dazziapp.com/) has already read on your computer. This is a separate viewer, not a screen inside Dazzi.

## Build yours

You need a Mac with Apple silicon or a Windows PC (x64).

1. [Download Dazzi](https://dazziapp.com/download/), open it and choose the folders it may read. Leave it open until it has read them. Thousands of files take a while.
2. Download this repository (**Code**, then **Download ZIP**) and unzip it.
3. Start it:
    - **Mac:** open **Terminal**. Type `bash` and a space, drag `start.sh` from the unzipped folder into the window, and press Return.
    - **Windows:** double-click `start.bat` in the unzipped folder. If Windows asks whether to run it, that is because the file came from the internet.

Your browser opens with your own files in it. Nothing else has to be installed. To stop, press Control-C in that window or close it.

## Add your AI chats

Dazzi can read the chats that coding AIs keep on your computer: Claude Code, Codex, Gemini CLI, Antigravity and more. It can't read chats you had on claude.ai, chatgpt.com or a phone, because those are not stored on your computer.

1. In Dazzi, open **Settings**, then **All Connections**, and connect **AI Sessions**. Choose which AIs it may read. Leave Dazzi open until it has read them.
2. Start this viewer again. Every AI becomes a petal, and an area of the brain.

On a computer with less than 16 GB of memory, or a PC without an NVIDIA graphics card, Dazzi 0.10.4 reads your chats but can't search them. This viewer then looks up the words of your question itself. The step below doesn't work there yet.

To let the AIs look things up in each other's chats, open **Settings**, then **Connect external agents** in Dazzi. Copy the prompt for each AI and paste it into that AI.

## Use it

- Type a question and press Return. The first light takes a few seconds.
- Click a name to read the part that matched. Esc goes back.
- Drag to turn it, scroll to zoom, point at a dot to see which file or chat it is.

There are two looks of the same files and chats. **Blue look** and **Gold look** at the bottom of the page switch between them.

- **Gold:** press B to switch between the flower and the brain.
- **Blue:** pick a shape at the bottom, or press 1 to 5. **Tour** (or T) shows all five in 17 seconds with nothing else on the screen. Esc stops it.

## What you are looking at

- One bright dot is one file or one chat. In the gold look the small dots around it are its paragraphs, or what was said. In the blue look they are its words: with many words one dot stands for several, with few a word has several dots. A petal, or an area of the brain, is a folder or an AI.
- Only up to 1,200 files and chats are drawn, and up to 190 of one folder or AI, the newest first. Questions still search all of them, and a match that was not drawn takes a dot of its folder or AI.
- What lights up are search results, at most 8. No AI model writes an answer here. For an answer with sources, ask in Dazzi itself.
- The brain and the other shapes are only shapes. Which folder lands in which area means nothing. The light sweeping across, the thin lines, the sparks, the folds of the brain and the metal rings are decoration.

## Your files

- It reads the index Dazzi keeps on your computer. It doesn't open, change or copy your files or chats, and it saves nothing.
- The page is served to your own computer only, and it loads nothing from the internet.
- Questions go to the search tool inside Dazzi, which follows your Dazzi settings.
- Your file names and the first words of your chats are on the screen. Check them before you film it.

## If it does not start

- *Dazzi has not finished reading your files yet*: leave Dazzi open longer, then try again.
- *Port 4791 is in use*: on a Mac, type `PORT=4800 ` before `bash`. On Windows, open Command Prompt in the folder, type `set PORT=4800`, then `start.bat`.

Tested with Dazzi 0.10.0 and 0.10.4 on macOS 27, and 0.10.4 on Windows Server 2025 (x64). A later version of Dazzi may store its index differently.

## License

The viewer is [MIT](LICENSE). The parts below keep their own licenses.

## Credits

- Brain shape: ICBM 152 2009a, McConnell Brain Imaging Centre, McGill University (`app/BRAIN-NOTICE.txt`), in both looks
- [three.js](https://threejs.org/), MIT (`app/three/LICENSE`)
- [Pretendard](https://github.com/orioncactus/pretendard), SIL Open Font License (`app/Pretendard-OFL.txt`)
- Inspired by karbyvisuals' [Obsidian LARP](https://www.instagram.com/reel/DhC7ZFvRny1/)
- The blue look is inspired by emra.krius' [AI Brain](https://www.instagram.com/reel/DhTuITPC-1S/)
