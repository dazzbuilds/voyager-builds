"""python3 src/behave/stems.py      after every new build of the plan: thickness of the 13 broken young trunks (parts/world/plants.npz) -> src/behave/stems.json [[x, z, cm]..]; world.places does not carry it"""
import json,os; import numpy as np
D=os.path.dirname(os.path.abspath(__file__)); R=next(p for p in(D+'/../../..',D+'/../../../..') if os.path.exists(p+'/parts/world/plants.npz')); d=np.load(R+'/parts/world/plants.npz',allow_pickle=True); n=d['names'][d['name']].astype(str)
q=[[round(float(d['x'][i]),2),round(float(-d['y'][i]),2),round(float(d['trunk_cm'][i]),1)] for i in np.flatnonzero(np.char.find(n,'deadwood_thin')>=0)]; json.dump(q,open(D+'/stems.json','w')); print(len(q),'broken young trunks',q)
