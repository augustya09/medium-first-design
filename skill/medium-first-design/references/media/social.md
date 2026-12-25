# Social

Feed posts, carousels, stories, reel covers, video thumbnails.

## How it's met

- At thumb speed, between a friend's holiday and an advert. About a second.
- Small: the width of a phone, or a third of that in the profile grid. Sound off.
- The caption, the account name and the comments are already there. The picture doesn't have to repeat them.

## What only social can do

| It can… | For example |
|---|---|
| **Be swiped** | One wide drawing cut across the slides, so the edge pulls you on. The answer on the next slide |
| **Loop** | A few seconds where the end is the beginning |
| **Be replied to** | A real question, a poll, "send this to the one who…" |
| **Use the grid** | Three or nine tiles that make a picture on the profile |
| **Look like the place** | A photo, a screenshot, a note, a chat. Native things stop people that adverts don't |
| **Come in parts** | The same frame every Monday, with one thing changed |
| **Be saved** | A checklist or a map they'll want later |

## Structure

- **Post:** one idea, one picture, one line. If it needs a second line, it's a carousel or a caption.
- **Carousel:** the first slide makes a promise or asks something, in under eight words. One step per slide. The last slide says what to do. Something runs across the edges, so the swipe feels wanted.
- **Story:** full height, one point per screen, room left for a sticker or link.
- **Thumbnail:** one face or object, at most four or five words, readable at 160 px wide. It shouldn't repeat the title next to it.

## Numbers

Platforms change these. Check if the job is important.

| | |
|---|---|
| Feed post | 1080 × 1350 (4:5) is the safe default |
| Profile grid | Shows 3:4, so a 4:5 post loses about 34px on each side. Keep text 80px in |
| Story, reel | 1080 × 1920. Keep text out of the top 14% and the bottom 20%, and 65px in from the sides. For reels, leave the bottom 35% |
| Video thumbnail | 1280 × 720. The length covers the bottom right corner |
| Smallest text | 28px on a 1080 canvas; 40px is better |
| Headline | 90px or more on a 1080 canvas |

**Building it in HTML:** one element per slide, each exactly the canvas size, marked `data-canvas`. `eye.py look --size 1080x1350` saves each one as a PNG at the right size, ready to post.

## Signs it belongs somewhere else

- **It's a poster, shrunk:** date, venue, map, four logos, six sizes of text.
- **It has a QR code.** They're holding the phone that would need to scan it. Use the link sticker or "link in bio".
- **It's a web page:** cards, buttons that don't press, an address bar.
- **It's a slide:** a heading and four bullet points.
- **It's an advert:** a logo first, a stock photo and a slogan.

## Prove it

- `look --size …`, then open the small copy. At 110px wide, does it still stop you?
- Put it in the middle of nine posts from other accounts. Does it look like it belongs, and still stand out?
- Cover the caption, then cover the picture. Each should add something.
- `measure --medium social`. For a story, that includes the safe areas.

## Enhancing one

Take words out first. Half of them belong in the caption. Then make the one picture fill the frame, and set the line in one strong size. For an account, fix the series rather than one post: a frame, a type style and a colour rule that survive fifty posts.
