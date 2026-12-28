import numpy as np,pickle,os
BS='neutral browDownL browDownR browInnerUp browOuterUpL browOuterUpR cheekPuff cheekSquintL cheekSquintR eyeBlinkL eyeBlinkR eyeLookDownL eyeLookDownR eyeLookInL eyeLookInR eyeLookOutL eyeLookOutR eyeLookUpL eyeLookUpR eyeSquintL eyeSquintR eyeWideL eyeWideR jawForward jawLeft jawOpen jawRight mouthClose mouthDimpleL mouthDimpleR mouthFrownL mouthFrownR mouthFunnel mouthLeft mouthLowerDownL mouthLowerDownR mouthPressL mouthPressR mouthPucker mouthRight mouthRollLower mouthRollUpper mouthShrugLower mouthShrugUpper mouthSmileL mouthSmileR mouthStretchL mouthStretchR mouthUpperUpL mouthUpperUpR noseSneerL noseSneerR'.split()
I={n:i for i,n in enumerate(BS)}
def m(b,n):return float(max(b[I[n+'L']],b[I[n+'R']]) if n+'L' in I else b[I[n]])
def av(b,n):return float((b[I[n+'L']]+b[I[n+'R']])/2)
KEYS=['smile','open','browUp','browDown','blink','pucker','frown','inner']
def code(b):  # eight plain things a face does
    return np.array([av(b,'mouthSmile'),b[I['jawOpen']],av(b,'browOuterUp'),av(b,'browDown'),av(b,'eyeBlink'),max(b[I['mouthPucker']],b[I['mouthFunnel']]),av(b,'mouthFrown')+.5*b[I['mouthShrugLower']],b[I['browInnerUp']]],np.float32)
