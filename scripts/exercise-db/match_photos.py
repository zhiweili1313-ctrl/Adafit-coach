"""Match exerciseDb.json entries to free-exercise-db (Unlicense) photos by English name.

Usage: python3 scripts/exercise-db/match_photos.py free-exercise-db/dist/exercises.json exercises-dataset/data/exercises.json
Writes field 'p' (two image paths) into src/data/exerciseDb.json for confident matches.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
STOP = {'the', 'a', 'on', 'with', 'to', 'of', 'and', 'male', 'female', 'pov', 'back', 'side', 'v', '2', '3', 'version'}
SYN = {'biceps': 'bicep', 'triceps': 'tricep', 'pullups': 'pullup', 'pushups': 'pushup', 'situp': 'situp', 'curls': 'curl',
       'raises': 'raise', 'rows': 'row', 'presses': 'press', 'squats': 'squat', 'lunges': 'lunge', 'flyes': 'fly', 'flye': 'fly',
       'flys': 'fly', 'dips': 'dip', 'crunches': 'crunch', 'extensions': 'extension', 'shrugs': 'shrug', 'kicks': 'kick',
       'barbells': 'barbell', 'dumbbells': 'dumbbell', 'lying': 'lying', 'db': 'dumbbell', 'bb': 'barbell', 'lat': 'lat'}
EQUIP = {'body weight': 'body only', 'dumbbell': 'dumbbell', 'barbell': 'barbell', 'cable': 'cable', 'leverage machine': 'machine',
         'smith machine': 'machine', 'sled machine': 'machine', 'kettlebell': 'kettlebells', 'band': 'bands', 'resistance band': 'bands',
         'ez barbell': 'e-z curl bar', 'stability ball': 'exercise ball', 'medicine ball': 'medicine ball', 'roller': 'foam roll'}

def tokens(name):
    name = name.lower().replace('pull-up', 'pullup').replace('pull up', 'pullup').replace('push-up', 'pushup').replace('push up', 'pushup')
    name = name.replace('sit-up', 'situp').replace('sit up', 'situp').replace('chin-up', 'chinup').replace('chin up', 'chinup')
    name = re.sub(r'\(.*?\)', ' ', name)
    words = re.findall(r'[a-z0-9]+', name)
    return {SYN.get(w, w) for w in words if w not in STOP}

MODIFIERS = {'standing', 'seated', 'one', 'two', 'arm', 'arms', 'leg', 'legs', 'single', 'lying', 'close', 'grip', 'wide', 'narrow',
             'incline', 'decline', 'flat', 'bench', 'alternate', 'alternating', 'kneeling', 'reverse', 'neutral', 'palms', 'up', 'down',
             'in', 'over', 'bent', 'behind', 'head', 'neck', 'front', 'rear', 'high', 'low', 'machine', 'lever', 'cable', 'barbell',
             'dumbbell', 'kettlebell', 'band', 'smith', 'ez', 'bar', 'rope', 'attachment', 'weighted', 'bodyweight', 'body', 'only',
             'double', 'hammer', 'full', 'range', 'motion', 'v', 'medium', 'stability', 'ball', 'exercise', 'on', 'floor', 'mat'}

STRICT = {'incline', 'decline', 'lying', 'reverse', 'rear', 'kneeling', 'hang', 'behind', 'one', 'single', 'close', 'wide', 'hammer', 'front', 'overhead'}
GEAR = {'barbell': 'barbell', 'dumbbell': 'dumbbell', 'kettlebell': 'kettlebells', 'cable': 'cable', 'band': 'bands', 'smith': 'machine',
        'lever': 'machine', 'machine': 'machine', 'ez': 'e-z curl bar', 'ball': 'exercise ball'}
DS_GEAR = {'body weight': 'body only', 'dumbbell': 'dumbbell', 'barbell': 'barbell', 'olympic barbell': 'barbell', 'cable': 'cable',
           'leverage machine': 'machine', 'smith machine': 'machine', 'sled machine': 'machine', 'assisted': 'machine',
           'kettlebell': 'kettlebells', 'band': 'bands', 'resistance band': 'bands', 'ez barbell': 'e-z curl bar',
           'stability ball': 'exercise ball', 'medicine ball': 'medicine ball', 'roller': 'foam roll'}

def core(tok):
    return {w for w in tok if w not in MODIFIERS}

def main(src):
    free = [x for x in json.load(open(src, encoding='utf-8')) if len(x.get('images', [])) >= 2]
    db_path = os.path.join(ROOT, 'src', 'data', 'exerciseDb.json')
    en_path = os.path.join(ROOT, 'src', 'data', 'exerciseDb.en.json')
    db = json.load(open(db_path, encoding='utf-8'))
    raw_equipment = {x['id']: x['equipment'] for x in json.load(open(sys.argv[2], encoding='utf-8'))} if len(sys.argv) > 2 else {}
    en = json.load(open(en_path, encoding='utf-8'))
    free_tok = [(tokens(x['name']), x) for x in free]
    matched = 0
    for item in db:
        item.pop('p', None)
        item.pop('pn', None)
        name = en.get(item['i'], [item['e']])[0]
        mine = tokens(name)
        if not mine:
            continue
        best, score = None, 0.0
        for ft, x in free_tok:
            if not ft:
                continue
            j = len(mine & ft) / len(mine | ft)
            if j > score:
                best, score = x, j
        theirs = tokens(best['name']) if best else set()
        same_core = best is not None and core(mine) == core(theirs) and core(mine)
        if same_core:
            # positions/grips that change the picture must agree
            if (mine & STRICT) != (theirs & STRICT):
                same_core = False
            # equipment must agree when both sides name it
            mine_gear = DS_GEAR.get(raw_equipment.get(item['i'], ''), '')
            if mine_gear and best.get('equipment') and best['equipment'] not in (mine_gear, 'other') and not (mine_gear == 'body only' and best['equipment'] in ('body only', None)):
                same_core = False
        if best and same_core and (score >= 0.99 or (score >= 0.6 and len(mine & theirs) >= 2)):
            item['p'] = best['images'][:2]
            matched += 1
    json.dump(db, open(db_path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('matched', matched, 'of', len(db))

if __name__ == '__main__':
    main(sys.argv[1])
