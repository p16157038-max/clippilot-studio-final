"""Authored caption selection. No locale preference or automatic translation is read."""
import re

CAPTION_LANGUAGES=('zh','vi','both','en','fr','es','de','pt','id','custom')

def canonical_language_tag(value):
    if not isinstance(value,str) or len(value)>32 or not re.fullmatch(r'[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*',value):return None
    result=[]
    for index,part in enumerate(value.split('-')):
        result.append(part.lower() if index==0 else part.title() if re.fullmatch(r'[A-Za-z]{4}',part) else part.upper() if re.fullmatch(r'[A-Za-z]{2}',part) else part.lower())
    return '-'.join(result)

def is_custom_language(value):return isinstance(value,str) and canonical_language_tag(value)==value
def is_caption_language(value):return isinstance(value,str) and value in CAPTION_LANGUAGES
def is_caption_map(value):
    return isinstance(value,dict) and len(value)<=24 and all(is_custom_language(code) and isinstance(text,str) and len(text)<=500 for code,text in value.items())

def caption_language_code(project):
    brief=project['brief'];language=brief['language']
    return 'zh-TW' if language in ('zh','both') else brief.get('customLanguage','custom') if language=='custom' else language

def scene_caption(project,scene):
    language=project['brief']['language']
    if language in ('zh','both'):return scene.get('lineZh','')
    if language=='vi':return scene.get('lineVi','')
    return scene.get('captions',{}).get(caption_language_code(project),'')

def scene_subtitle_lines(project,scene):
    return [scene.get('lineZh',''),scene.get('lineVi','')] if project['brief']['language']=='both' else [scene_caption(project,scene)]

def caption_character_limit(text):return 100 if re.search(r'[\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff]',text) else 180
