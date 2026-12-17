import numpy as np
d=np.load("mesh.npz"); d["pos"].astype("<f4").tofile("pos.bin"); d["f"].astype("<u4").tofile("f.bin"); d["part"].astype("u1").tofile("part.bin")
