"""harness/promo.py: turns harness/promo's shots into the looping GIF.

  python3 promo.py <frames.tsv> <out.gif>

frames.tsv has one shot per line: path, seconds to hold it, caption. Each shot is scaled to WIDTH
and gets its caption in a band below it. Shots with the same caption follow each other with a cut
(an agent printing line by line); a new caption fades in, and the last shot fades into the first, so
the GIF loops without a jump. ffmpeg makes the GIF; an MP4 of the same frames is left beside the
frames for anyone who wants a video file.
"""
import csv
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont

WIDTH = 1200
BAND = 64
FPS = 20
FADE = 0.3
BG = (13, 15, 20)
FG = (236, 239, 244)
FONT = "/System/Library/Fonts/SFNS.ttf"


def font(size):
    f = ImageFont.truetype(FONT, size)
    try:
        f.set_variation_by_name("Semibold")
    except (OSError, ValueError):
        pass
    return f


def card(path, caption):
    shot = Image.open(path).convert("RGB")
    shot = shot.resize((WIDTH, round(shot.height * WIDTH / shot.width)), Image.LANCZOS)
    band = BAND + (shot.height + BAND) % 2  # video wants an even height
    out = Image.new("RGB", (WIDTH, shot.height + band), BG)
    out.paste(shot, (0, 0))
    draw = ImageDraw.Draw(out)
    f = font(26)
    box = draw.textbbox((0, 0), caption, font=f)
    x = (WIDTH - (box[2] - box[0])) // 2 - box[0]
    y = shot.height + (band - (box[3] - box[1])) // 2 - box[1]
    draw.text((x, y), caption, font=f, fill=FG)
    return out


def main(tsv, gif):
    with open(tsv, newline="") as fh:
        rows = [(p, float(s), c) for p, s, c in csv.reader(fh, delimiter="\t")]
    cards = [card(p, c) for p, _, c in rows]
    frames = []
    for i, (img, (_, hold, caption)) in enumerate(zip(cards, rows)):
        frames += [img] * max(1, round(hold * FPS))
        nxt = (i + 1) % len(cards)
        if rows[nxt][2] != caption or nxt == 0:
            steps = round(FADE * FPS)
            frames += [Image.blend(img, cards[nxt], k / (steps + 1)) for k in range(1, steps + 1)]
    work = tempfile.mkdtemp(dir=os.path.dirname(tsv))
    for k, img in enumerate(frames):
        img.save(f"{work}/{k:04d}.png")
    src = ["-framerate", str(FPS), "-i", f"{work}/%04d.png"]
    ff = ["ffmpeg", "-loglevel", "error", "-y"]
    subprocess.run(ff + src + ["-vf", "palettegen=max_colors=256:stats_mode=full:reserve_transparent=0", f"{work}/palette.png"], check=True)
    subprocess.run(ff + src + ["-i", f"{work}/palette.png", "-lavfi",
                               "paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle", "-loop", "0", gif], check=True)
    mp4 = os.path.join(os.path.dirname(tsv), "promo.mp4")
    subprocess.run(ff + src + ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", mp4], check=True)
    print(f"{len(frames)} frames, {len(frames) / FPS:.1f} s, {os.path.getsize(gif) / 1e6:.1f} MB; video: {mp4}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
