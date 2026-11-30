"""Build src/data/exerciseDb.json from hasaneyldrm/exercises-dataset (MIT, text only).

Usage: python3 scripts/exercise-db/build.py path/to/exercises.json

Only names, categories, muscles, equipment and Chinese instruction steps are used.
The dataset's images/GIFs are (c) Gym visual and are NOT included.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

BODY = {'chest': 'chest', 'back': 'back', 'shoulders': 'shoulders', 'upper arms': 'arms', 'lower arms': 'arms',
        'upper legs': 'legs', 'lower legs': 'legs', 'waist': 'core', 'cardio': 'cardio', 'neck': 'other'}
EQUIP = {'body weight': '自重', 'dumbbell': '哑铃', 'cable': '绳索', 'barbell': '杠铃', 'leverage machine': '器械',
         'band': '弹力带', 'resistance band': '弹力带', 'smith machine': '史密斯机', 'kettlebell': '壶铃', 'weighted': '负重',
         'stability ball': '瑜伽球', 'ez barbell': '曲杆', 'assisted': '辅助器械', 'sled machine': '腿举/哈克机',
         'medicine ball': '药球', 'rope': '绳', 'roller': '泡沫轴', 'bosu ball': '波速球', 'olympic barbell': '杠铃',
         'wheel roller': '健腹轮', 'upper body ergometer': '手摇车', 'skierg machine': '滑雪机', 'hammer': '大锤',
         'stationary bike': '动感单车', 'tire': '轮胎', 'trap bar': '六角杠', 'elliptical machine': '椭圆机',
         'stepmill machine': '登阶机'}
MUSCLE = {'abs': '腹肌', 'pectorals': '胸大肌', 'biceps': '肱二头肌', 'glutes': '臀肌', 'delts': '三角肌', 'triceps': '肱三头肌',
          'upper back': '上背', 'lats': '背阔肌', 'calves': '小腿', 'quads': '股四头肌', 'quadriceps': '股四头肌',
          'forearms': '前臂', 'cardiovascular system': '心肺', 'hamstrings': '腘绳肌', 'spine': '竖脊肌', 'traps': '斜方肌',
          'trapezius': '斜方肌', 'adductors': '内收肌', 'serratus anterior': '前锯肌', 'abductors': '外展肌',
          'levator scapulae': '肩胛提肌', 'shoulders': '肩部', 'core': '核心', 'chest': '胸部', 'hip flexors': '髋屈肌',
          'obliques': '腹斜肌', 'lower back': '下背', 'rhomboids': '菱形肌', 'deltoids': '三角肌', 'rear deltoids': '三角肌后束',
          'brachialis': '肱肌', 'back': '背部', 'ankles': '脚踝', 'feet': '足部', 'rotator cuff': '肩袖',
          'latissimus dorsi': '背阔肌', 'ankle stabilizers': '踝部稳定肌', 'soleus': '比目鱼肌', 'wrists': '手腕',
          'upper chest': '上胸', 'wrist flexors': '腕屈肌', 'wrist extensors': '腕伸肌', 'abdominals': '腹肌',
          'sternocleidomastoid': '胸锁乳突肌', 'hands': '手部', 'groin': '腹股沟', 'grip muscles': '握力', 'lower abs': '下腹',
          'inner thighs': '大腿内侧', 'shins': '胫骨前肌'}

# Same movement filmed from another angle or as a near-identical variant in the source data.
VARIANT = re.compile(r'\s*(v\d|（[^）]*视角）|（变式）)$')

def built_in_names():
    src = open(os.path.join(ROOT, 'src', 'data', 'exercises.ts'), encoding='utf-8').read()
    return set(re.findall(r"name: '([^']+)'", src))

def main(src):
    data = json.load(open(src, encoding='utf-8'))
    names = {}
    for line in open(os.path.join(HERE, 'names-zh.tsv'), encoding='utf-8'):
        line = line.rstrip('\n')
        if line:
            en, zh = line.split('\t')
            names[en] = zh
    builtin = built_in_names()
    all_zh = {names[x['name']] for x in data}
    out, seen = [], set()
    for x in data:
        zh = names[x['name']]
        key = (zh, x['equipment'])
        if key in seen:  # drop exact duplicates (same name + equipment)
            continue
        if zh in builtin:  # already in the app's built-in list (with suggested weights)
            continue
        base = VARIANT.sub('', zh)
        if base != zh and base in all_zh:  # extra angle / v2 of a movement we keep
            continue
        if base != zh and re.search(r'v\d$', zh):  # lone "v2": show the plain name
            zh = base
        seen.add(key)
        secondary = []
        for m in x.get('secondary_muscles', []):
            z = MUSCLE.get(m, m)
            if z not in secondary and z != MUSCLE.get(x['target'], x['target']):
                secondary.append(z)
        out.append({
            'i': x['id'], 'n': zh, 'e': x['name'], 'b': BODY.get(x['body_part'], 'other'),
            'q': EQUIP.get(x['equipment'], x['equipment']), 't': MUSCLE.get(x['target'], x['target']),
            's': secondary[:4], 'st': [s.strip() for s in x['instruction_steps']['zh'] if s.strip()],
            # media file names only (no media): used when VITE_EXERCISE_MEDIA_BASE points at licensed copies
            'm': os.path.basename(x.get('image') or ''), 'g': os.path.basename(x.get('gif_url') or '')
        })
    # English names and steps, loaded only when the app language is English
    english = {}
    for x in data:
        name = ' '.join(w if w.isupper() else w[:1].upper() + w[1:] for w in x['name'].replace('в°', '°').split(' '))
        name = re.sub(r'\s*V\. ?\d+$', '', name).replace(' - (band Under Both Legs)', '')
        english[x['id']] = [name, [s.strip() for s in x['instruction_steps'].get('en', []) if s.strip()]]
    kept = {o['i'] for o in out}
    english = {k: v for k, v in english.items() if k in kept}
    with open(os.path.join(ROOT, 'src', 'data', 'exerciseDb.en.json'), 'w', encoding='utf-8') as f:
        json.dump(english, f, ensure_ascii=False, separators=(',', ':'))
    dest = os.path.join(ROOT, 'src', 'data', 'exerciseDb.json')
    with open(dest, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(len(out), 'exercises ->', dest, os.path.getsize(dest), 'bytes')

if __name__ == '__main__':
    main(sys.argv[1])
