"""Strict optional creator metadata. Absence preserves all legacy projects."""
from .domain import ProjectError
import json
from pathlib import Path
_catalog=json.loads((Path(__file__).resolve().parents[1]/'src/lib/marketing-catalog.json').read_text('utf-8'))
CATEGORY_IDS={row['id'] for row in _catalog['categories']}
INTENT_IDS={row['id'] for row in _catalog['intents']}

def validate_creator_fields(project, asset_ids):
    if 'audioTrack' in project:
        from .imported_audio import is_imported_audio
        if not is_imported_audio(project['audioTrack']):
            raise ProjectError('Imported audio is invalid')
    if 'soundtrack' in project['style'] and project['style']['soundtrack'] not in ('none','pulse','ambient','holiday-bells','cinematic-rise','botanical-lofi','playful-plucks','bold-beat'):
        raise ProjectError('style.soundtrack is unsupported')
    if 'campaignLook' in project['style'] and project['style']['campaignLook'] not in ('festive-pop','midnight-cinema','botanical-editorial','playful-stickers','graphic-punch','catalog-focus'):
        raise ProjectError('style.campaignLook is unsupported')
    if 'typography' in project['style'] and project['style']['typography'] not in ('brand-serif','modern-grotesk','editorial-contrast','bold-condensed','soft-humanist'):
        raise ProjectError('style.typography is unsupported')
    if 'marketing' in project:
        brief=project['marketing']
        if not isinstance(brief,dict) or not {'category','idea','message','audienceTension','action'}<=set(brief) or set(brief)-{'category','idea','message','audienceTension','action','intent','occasion','customDirection'} or not isinstance(brief['category'],str) or brief['category'] not in CATEGORY_IDS or any(not isinstance(brief[k],str) or len(brief[k])>500 for k in ('idea','message','audienceTension','action')) or ('intent'in brief and (not isinstance(brief['intent'],str) or brief['intent'] not in INTENT_IDS)) or any(k in brief and (not isinstance(brief[k],str) or len(brief[k])>500) for k in ('occasion','customDirection')):
            raise ProjectError('marketing brief is invalid')
    if 'creator' in project:
        value=project['creator']
        if not isinstance(value,dict) or set(value)!={'formatId','hookId','objective','platform'}:
            raise ProjectError('creator metadata is invalid')
        if any(not isinstance(value[key],str) or not 1<=len(value[key])<=100 for key in ('formatId','hookId')) or value['objective'] not in ('awareness','consideration','action') or value['platform'] not in ('reels','shorts','feed'):
            raise ProjectError('creator metadata is invalid')
    for asset in project['assets']:
        if 'role' in asset and asset['role'] not in ('hero','detail','context','process','before','after','alternative'):
            raise ProjectError('asset.role is unsupported')
    for scene in project['scenes']:
        if 'design' not in scene:
            continue
        value=scene['design']
        if not isinstance(value,dict) or not {'layout','animation','transition','role'}<=set(value) or set(value)-{'layout','animation','transition','role','secondaryAssetId','photoFit'}:
            raise ProjectError('scene.design is invalid')
        if value['layout'] not in ('hero','detail','split','poster','quote','steps','comparison','end-card') or value['animation'] not in ('fade','rise','typewriter','pop') or value['transition'] not in ('cut','fade','wipe') or value['role'] not in ('hook','problem','reveal','proof','process','choice','cta'):
            raise ProjectError('scene.design is unsupported')
        if 'secondaryAssetId' in value and (not isinstance(value['secondaryAssetId'],str) or value['secondaryAssetId'] not in asset_ids):
            raise ProjectError('scene.design.secondaryAssetId is unknown')
        if 'photoFit' in value and value['photoFit'] not in ('cover','contain'):
            raise ProjectError('scene.design.photoFit is unsupported')
