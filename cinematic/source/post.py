from snap import run
import cv2
# первый кадр для загрузки: совпадает с началом сцены
run([('pd.png',0,2880,1800,None),('pm.png',0,1170,2532,None)])
for a,k in(('pd',.5),('pm',.75)):
    i=cv2.imread(a+'.png');i=cv2.resize(i,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);cv2.imwrite(f'img/{a}.webp',i,[cv2.IMWRITE_WEBP_QUALITY,76])
