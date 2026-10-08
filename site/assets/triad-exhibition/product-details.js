// Original, user-approved design images. These are separate design studies,
// not reconstructed viewpoints or new product specifications from the film.
export const products = Object.freeze({
  controller: {
    name:'游戏手柄', category:'CONTROL', eyebrow:'THE ART OF PLAY', title:['尽兴，','不止一局。'],
    lede:'从掌心的轮廓，到指尖的光。', tagline:'尽兴，不止一局。', view:'正面设计图',
    source:'./assets/controller-design-front-4096.png?media=20261004', width:4096, height:2304,
    designFacts: [
      {"label":"操控布局","value":"错位双摇杆、十字方向键与菱形排列的 ABXY"},
      {"label":"外观层次","value":"烟熏透明面板，内层轮廓隐约可见"},
      {"label":"灯光轮廓","value":"顶部折线灯带与两处摇杆光环"},
    ],
    palette: [
      {"name":"石墨黑","color":"#1C252B"},
      {"name":"枪灰","color":"#7A858C"},
      {"name":"冰蓝","color":"#A0DDE8"},
    ],
    features: {
      stick: { label:'摇杆布局', alt:'原图中左摇杆的纹理与冰蓝环形细节', crop:[1190,520,600,570], index:'01 / 03', caption:'ANALOG / 01', title:'指尖之间，掌控自如。', copy:'双摇杆与十字方向键构成清晰的操控布局。环形冰蓝细节，勾勒出指尖落下的位置。', tags:['双摇杆','十字方向键'],
        details: [
          {"title":"同心层次","body":"深色摇杆顶面外侧是一圈细密颗粒纹，银灰基座与冰蓝细线沿同心轮廓展开。"},
          {"title":"凸起与暗缝","body":"摇杆从面板上方凸起，根部与基座之间形成暗缝；周围烟熏透明面板透出内层轮廓。"},
        ],
      },
      keys: { label:'独立按键', alt:'原图中的 A、B、X、Y 四个独立按键', crop:[2370,475,575,570], index:'02 / 03', caption:'ABXY / 02', title:'每一个选择，都清晰可见。', copy:'A、B、X、Y 四个独立按键，呈现立体的表面与分明的排列。深色外壳之上，每一处细节都各有位置。', tags:['独立 ABXY 按键','立体轮廓'],
        details: [
          {"title":"菱形排列","body":"Y 位于上方，A 位于下方，X 与 B 分列左右。四枚圆形按键各自独立，与周围面板留出间隔。"},
          {"title":"深色键面，浅灰字母","body":"浅灰字母落在深色顶面上，圆弧侧壁带有窄小高光，将每枚按键的立体边缘区分开。"},
        ],
      },
      light: { label:'冰蓝灯带', alt:'原图顶部沿外壳轮廓延伸的冰蓝灯带', crop:[1500,375,1040,290], index:'03 / 03', caption:'ICE BLUE / 03', title:'让光，沿轮廓延伸。', copy:'一抹冰蓝沿顶部曲线展开，与烟熏透明外观相映。将科技感收进简洁的线条，让层次在光中显现。', tags:['冰蓝线条','烟熏透明外观'],
        details: [
          {"title":"随轮廓转折","body":"顶部冰蓝线条从两侧向中央收低，中段拉成一条横线，沿银灰上缘的折线轮廓延伸。"},
          {"title":"窄线与宽面","body":"窄灯线介于银灰饰面与深色面板之间。宽面的柔和反光，与细线的冷亮光形成层次。"},
        ],
      },
    },
  },
  keyboard: {
    name:'机械键盘', category:'TYPE', eyebrow:'ROOM FOR IDEAS', title:['把灵感，','写成可能。'],
    lede:'让每一个念头，在指尖成形。', tagline:'把灵感，写成可能。', view:'正面设计图',
    source:'./assets/keyboard-design-front-5404.png?media=20261004', width:5404, height:3040,
    designFacts: [
      {"label":"排列形态","value":"紧凑横列，长条空格键与独立方向区域"},
      {"label":"外观层次","value":"浅灰半透明键帽，烟熏深色边框"},
      {"label":"灯光分布","value":"键隙冰蓝亮点与前沿横向灯线"},
    ],
    palette: [
      {"name":"雾灰","color":"#A0A5A9"},
      {"name":"烟熏黑","color":"#30383F"},
      {"name":"冰蓝","color":"#86D6F2"},
    ],
    features: {
      caps: { label:'键帽层次', alt:'键盘原图中半透明键帽与键隙冰蓝底光', crop:[1050,1070,1400,715], index:'01 / 03', caption:'KEYCAPS / 01', title:'让灵感，落在指尖。', copy:'半透明键帽透出内部轮廓，冰蓝底光穿过键隙。深浅相映，让每一枚键帽都有清晰的立体层次。', tags:['半透明键帽','冰蓝底光'],
        details: [
          {"title":"键面与侧壁","body":"浅灰顶面的圆角边缘向下收拢，侧壁颜色更深；半透明的视觉层次透出下方暗色支撑轮廓。"},
          {"title":"键隙里的光","body":"冰蓝亮点集中在每行键帽下方与键隙之间，与深色底板形成小范围的明暗对比。"},
        ],
      },
      arrows: { label:'方向区域', alt:'键盘原图右下方的方向键与烟熏透明边框', crop:[4100,1740,900,560], index:'02 / 03', caption:'DIRECTION / 02', title:'边界清晰，表达自由。', copy:'方向键沿边框排列，独立的键帽轮廓与烟熏透明外壳彼此呼应。将秩序收进紧凑的空间，让细节自然展开。', tags:['方向键区域','烟熏透明边框'],
        details: [
          {"title":"方向区域的排列","body":"左、下、右三个方向键横向排开，圆角键帽沿右侧边框收拢，形成独立的局部区域。"},
          {"title":"内外两道轮廓","body":"键帽外侧留有一圈窄边，烟熏透明外壳与银灰边缘叠合，拐角处延续圆弧轮廓。"},
        ],
      },
      rim: { label:'边框灯带', alt:'键盘原图空格键、前沿边框及横向冰蓝灯带', crop:[1640,1770,1580,500], index:'03 / 03', caption:'LIGHT EDGE / 03', title:'一抹冰蓝，贯穿轮廓。', copy:'细窄灯带沿键盘前沿横向延伸，与深色边框形成叠层。把光藏在线条里，让简洁的外形多一分层次。', tags:['横向灯带','深色叠层边框'],
        details: [
          {"title":"长键的横向比例","body":"长条空格键横跨画面中段，宽阔键面带有柔和反光，与下方较深的侧壁拉开明暗层次。"},
          {"title":"前沿叠层","body":"细窄冰蓝灯线位于前沿边框内侧，上方保留一条深色间隔；横向亮线与长键相互呼应。"},
        ],
      },
    },
  },
  drone: {
    name:'四旋翼无人机', category:'FLIGHT', eyebrow:'BEYOND THE FAMILIAR', title:['换个视角，','看世界。'],
    lede:'带着好奇，探索视野之外。', tagline:'换个视角，看世界。', view:'右前设计图',
    source:'./assets/drone-design-right-front-2848.png?media=20261004', width:2848, height:1600,
    designFacts: [
      {"label":"展开结构","value":"四条机臂连接四处独立环形护桨轮廓"},
      {"label":"外观层次","value":"烟熏顶盖与银灰切面相接"},
      {"label":"灯光轮廓","value":"冰蓝线条沿机头、机臂与护桨环展开"},
    ],
    palette: [
      {"name":"深空黑","color":"#121D25"},
      {"name":"银灰","color":"#83949E"},
      {"name":"冰青蓝","color":"#72E3F5"},
    ],
    features: {
      shell: { label:'机身轮廓', alt:'无人机原图的烟熏顶盖、机头切面与冰蓝线条', crop:[1110,510,635,455], index:'01 / 03', caption:'AIRFRAME / 01', title:'以线条，展开探索。', copy:'烟熏顶盖与多面机身相接，冰蓝线条沿前缘延伸。近看切面的转折，感受深色外观之下的层次。', tags:['烟熏顶盖','机身切面'],
        details: [
          {"title":"顶盖与围边","body":"深色顶盖沿中轴隆起，两侧由银灰折面围合；宽反光面与窄转折相邻，勾勒出机头棱线。"},
          {"title":"机头折线光","body":"冰蓝灯线沿机头两侧向下折转，接入机臂上的细线；发光集中在边缘，深色面板仍保留层次。"},
        ],
      },
      optics: { label:'前置镜组', alt:'无人机原图机头下方的前置镜头组件', crop:[1240,860,535,320], index:'02 / 03', caption:'OPTICS / 02', title:'把好奇，带向更远。', copy:'前置镜组位于机头下方，镜面、圆形结构与两侧连接件清晰分层。换一个观察角度，发现机身细节里的秩序。', tags:['前置镜组','独立连接结构'],
        details: [
          {"title":"中央镜面","body":"前置镜组位于机头下方，中央深色镜面由多层同心圆边缘包围，反光集中在窄小环面。"},
          {"title":"两侧圆柱轮廓","body":"镜头两侧可见圆柱状连接轮廓，银灰端面与深色边缘交替，与上方机身留出结构间隙。"},
        ],
      },
      rotor: { label:'旋翼组件', alt:'无人机原图左前方护桨环、旋翼与机臂连接处', crop:[435,810,600,300], index:'03 / 03', caption:'ROTOR / 03', title:'展开，准备出发。', copy:'环形护桨轮廓、旋翼与机臂彼此衔接。冰蓝细节沿边缘展开，勾勒出轻盈舒展的形态。', tags:['环形护桨轮廓','旋翼与机臂'],
        details: [
          {"title":"三叶与圆环","body":"三片深色桨叶围绕中心轴展开，外侧环形轮廓将旋翼与背景分开，弧线与直线相互映衬。"},
          {"title":"机臂连接层次","body":"细长机臂接向旋翼下方，圆柱底座、护桨环与亮边前后错开，形成清楚的叠层关系。"},
        ],
      },
    },
  },
});
