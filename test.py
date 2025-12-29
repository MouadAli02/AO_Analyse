import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()
api_key = os.getenv('OPENROUTER_API_KEY')
client = OpenAI(base_url='https://openrouter.ai/api/v1', api_key=api_key)

print('Test API...')
try:
    models = client.models.list()
    print('API OK, modèles:', len(models.data))
except Exception as e:
    print('API ERROR:', e)