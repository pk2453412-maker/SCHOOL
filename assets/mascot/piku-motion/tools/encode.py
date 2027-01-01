"""Encode the motion studio reel with Blender's video sequencer."""
import bpy,sys,json
from pathlib import Path
out = Path(__file__).resolve().parents[1]
catalog=json.loads((out/'motion.json').read_text())
folder=Path(sys.argv[-1]).resolve() / 'frames'
funny = '--funny' in sys.argv
if funny: catalog['clips']=catalog['clips'][25:45]
magic = '--magic' in sys.argv
count = sum(c['frames'] for c in catalog['clips'])
if magic: count = 8 + sum(c['frames']+35 for c in catalog['clips'][45:])
frames=[folder/f'{n+1:04}.jpg' for n in range(count)]
assert all(f.is_file() for f in frames)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.frame_start=1
s.frame_end=len(frames)
s.render.fps=catalog['fps']
s.render.resolution_x=s.render.resolution_y=720
s.render.resolution_percentage=100
s.view_settings.view_transform='Standard'
track=s.sequence_editor_create().strips.new_image('Piku',str(frames[0]),1,1)
for f in frames[1:]:
    track.elements.append(f.name)
track.frame_final_duration=len(frames)
s.render.image_settings.media_type='VIDEO'
s.render.image_settings.file_format='FFMPEG'
s.render.ffmpeg.format='MPEG4'
s.render.ffmpeg.codec='H264'
s.render.ffmpeg.constant_rate_factor='HIGH'
s.render.ffmpeg.audio_codec='NONE'
s.render.filepath=str(folder.parent/'Funny_20.mp4' if funny else out/'Piku_Motion.mp4')
if magic: s.render.filepath=str(folder.parent/'Piku_Magic.mp4')
bpy.ops.render.render(animation=True)
movie=bpy.data.movieclips.load(s.render.filepath)
assert movie.frame_duration==len(frames)
print('Movie verified',movie.frame_duration)
