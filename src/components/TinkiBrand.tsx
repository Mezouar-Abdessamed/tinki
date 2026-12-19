import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";
import { useWebsiteAppearance } from "@/lib/website-appearance";
import { websiteThemes } from "@/lib/website-theme";
import { Popover, PopoverAnchor, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Fragment, useId, useRef, useState, useEffect } from "react";
import { splitTinkiBrandTokens } from "@/lib/tinki-brand-tokens";

/**
 * Geometric path from Tinki's signature QR-center mark (/public/assets/tinki-qr-logo.svg),
 * reusable as an inline SVG emblem when needed.
 */
export function TinkiQrMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="240 220 720 720"
      aria-hidden="true"
      className={className}
    >
      <g transform="translate(610 660) rotate(-36) translate(-87 0)">
        <path
          d="M315 130 L-10 130 A130 130 0 0 1 -10 -130 L236 -130 A65 65 0 0 1 236 0 L78 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="96"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <circle cx="818" cy="337" r="84" fill="currentColor" />
    </svg>
  );
}

/**
 * Primary Tinki emblem: a beveled carbon-glass tile housing a
 * dual-tone cyan-teal link-ribbon and warm amber node.
 */
export function TinkiEmblem({ className = "h-8 w-8" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `tinki-tile-${uid}`;
  const strokeId = `tinki-stroke-${uid}`;
  const nodeId = `tinki-node-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1b2230" />
          <stop offset="100%" stopColor="#0f131b" />
        </linearGradient>
        <linearGradient
          id={strokeId}
          x1="14"
          y1="50"
          x2="50"
          y2="14"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--primary-glow)" />
        </linearGradient>
        <linearGradient id={nodeId} x1="38" y1="12" x2="52" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--verified)" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        fill="none"
        stroke="white"
        strokeOpacity="0.14"
        strokeWidth="1.5"
      />

      {/* Re-proportioned Tinki ribbon loop */}
      <g transform="translate(32 37) rotate(-36) translate(-4 0) scale(0.044)">
        <path
          d="M315 130 L-10 130 A130 130 0 0 1 -10 -130 L236 -130 A65 65 0 0 1 236 0 L78 0"
          fill="none"
          stroke={`url(#${strokeId})`}
          strokeWidth="112"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Signature warm signal-amber node */}
      <circle cx="46.5" cy="17.5" r="5.5" fill={`url(#${nodeId})`} />
    </svg>
  );
}

const TINKI_LOGO_PATH =
  "M390.5 1275.5C360.3 1273.7 340.4 1271.3 323.5 1267.4C305.1 1263.2 299.3 1261.8 297.0 1261.0C295.6 1260.5 289.8 1258.7 284.0 1256.9C264.7 1251.0 250.6 1246.3 244.0 1243.5C226.1 1236.0 199.5 1222.8 190.8 1217.2C186.8 1214.5 179.4 1210.0 174.5 1207.0C130.5 1180.7 92.8 1144.2 59.7 1095.8C56.0 1090.4 53.0 1085.7 53.0 1085.3C53.0 1085.0 52.4 1083.9 51.6 1083.1C49.0 1080.0 37.0 1057.3 33.4 1048.6C32.0 1045.3 30.5 1041.6 30.1 1040.5C13.8 1001.3 6.0 959.8 6.0 911.7C6.0 886.8 7.6 870.6 12.6 846.5C17.9 821.3 30.9 782.1 38.2 769.5C39.8 766.8 41.5 763.8 42.0 763.0C42.5 762.2 44.1 759.2 45.6 756.5C58.3 732.6 88.5 694.2 110.1 674.5C113.1 671.8 120.9 664.5 127.5 658.4C134.1 652.3 141.1 646.0 143.0 644.4C147.7 640.6 161.1 628.8 174.5 616.5C180.6 611.0 188.0 604.4 191.0 601.9C194.0 599.3 200.3 593.7 205.0 589.4C216.9 578.4 226.0 570.4 244.1 554.9C252.7 547.5 264.6 537.0 270.7 531.5C296.0 508.4 323.1 484.7 344.6 466.5C351.1 461.0 361.4 451.8 367.5 446.0C373.6 440.2 384.8 430.3 392.5 424.0C400.2 417.7 411.4 407.8 417.5 401.9C423.6 396.1 434.1 386.9 441.0 381.5C447.9 376.1 458.2 367.1 464.0 361.6C469.8 356.0 479.4 347.4 485.5 342.5C491.5 337.6 499.4 330.8 503.2 327.5C506.9 324.2 516.4 315.8 524.2 308.8C532.1 301.9 541.9 293.4 546.0 290.0C550.1 286.6 556.6 281.2 560.5 278.1C577.5 264.1 602.0 246.8 613.5 240.7C620.0 237.3 643.9 226.0 644.6 226.0C645.0 226.0 648.4 224.5 652.4 222.7C658.9 219.6 672.3 214.9 682.5 212.2C710.7 204.4 731.8 200.3 758.5 197.3C777.7 195.2 830.2 194.8 844.0 196.7C848.7 197.4 858.4 198.6 865.5 199.5C910.3 205.1 954.6 218.8 1000.5 241.5C1032.7 257.4 1074.6 287.5 1093.1 308.1C1128.8 347.8 1138.0 361.3 1152.7 395.5C1161.8 416.6 1167.5 437.9 1171.2 464.0C1174.6 488.9 1168.5 534.2 1158.3 558.0C1145.3 588.6 1129.0 611.7 1107.5 629.9C1102.6 634.1 1094.9 640.9 1090.5 645.0C1086.1 649.1 1073.2 660.3 1062.0 669.8C1050.7 679.3 1036.8 691.1 1031.0 696.1C1025.2 701.1 1014.3 710.2 1006.8 716.3C999.3 722.5 978.6 739.9 960.9 755.0C943.2 770.1 923.2 787.0 916.5 792.5C909.8 798.0 900.5 805.9 895.9 810.0C886.5 818.5 873.9 829.1 861.1 839.4C856.4 843.1 850.0 848.6 847.0 851.5C844.0 854.4 835.0 862.1 827.0 868.5C819.0 875.0 810.5 882.2 808.0 884.4C784.1 905.9 754.3 928.8 741.7 935.5C709.4 952.7 665.0 955.8 626.1 943.5C607.5 937.6 582.8 918.7 571.6 901.6C566.2 893.4 560.0 881.1 560.0 878.6C560.0 877.9 559.3 875.4 558.5 873.1C551.1 852.1 556.6 813.4 569.7 793.5C580.3 777.3 586.1 771.6 623.0 740.7C631.0 734.0 638.6 727.6 640.0 726.4C641.4 725.2 644.8 722.2 647.6 719.8C650.5 717.5 656.4 712.4 660.7 708.5C665.1 704.6 671.7 699.0 675.5 696.0C679.2 693.0 687.2 686.2 693.3 681.0C718.1 659.5 722.0 656.5 732.7 651.1C746.8 644.0 762.5 638.6 776.0 636.0C784.7 634.4 791.5 631.0 800.1 624.2C811.3 615.3 840.9 590.1 848.7 582.7C852.1 579.5 857.1 575.1 859.9 573.1C869.7 565.8 892.7 545.1 904.6 532.8C914.3 522.8 917.5 518.8 920.5 512.8C935.9 481.6 917.0 446.4 873.5 425.0C847.6 412.3 831.8 408.7 801.5 408.7C751.4 408.7 710.9 426.7 663.0 470.4C658.9 474.1 651.2 480.8 646.0 485.1C640.8 489.5 632.0 497.1 626.5 502.1C621.0 507.1 607.5 519.1 596.5 528.7C585.5 538.4 573.4 549.3 569.5 553.0C565.6 556.6 557.3 564.1 551.0 569.5C544.7 574.9 535.0 583.4 529.4 588.4C506.6 608.9 494.5 619.5 484.3 627.9C478.4 632.8 468.3 641.6 462.0 647.6C455.7 653.5 444.9 663.0 438.0 668.8C431.1 674.5 421.0 683.4 415.5 688.5C410.0 693.5 397.6 704.5 388.0 712.8C378.4 721.1 363.4 734.1 354.8 741.7C346.1 749.3 334.0 759.9 327.8 765.3C282.3 805.1 263.5 832.7 252.4 876.5C249.9 886.4 249.9 919.9 252.4 931.5C257.7 955.8 268.6 977.8 285.1 997.6C294.7 1009.1 314.1 1025.2 327.8 1032.9C355.6 1048.7 374.7 1055.8 400.0 1059.9C424.1 1063.7 435.1 1064.0 558.5 1063.5C669.5 1063.0 692.6 1062.5 705.5 1060.0C708.2 1059.5 714.8 1058.4 720.0 1057.4C732.6 1055.3 743.5 1052.5 751.2 1049.4C754.7 1048.0 761.8 1045.3 767.0 1043.3C794.9 1032.8 828.3 1012.0 850.0 991.5C856.6 985.2 875.3 969.1 885.8 960.5C887.9 958.9 895.1 952.6 902.0 946.5C908.9 940.4 917.0 933.4 920.0 931.0C923.0 928.5 932.9 920.0 942.0 912.0C951.2 904.0 964.9 892.1 972.6 885.5C980.2 878.9 988.7 871.5 991.5 869.0C994.2 866.5 1000.8 861.0 1006.0 856.8C1011.2 852.6 1022.7 842.5 1031.5 834.4C1040.3 826.3 1050.2 817.7 1053.5 815.3C1062.6 808.5 1081.3 792.6 1092.0 782.5C1097.3 777.5 1107.4 768.8 1114.5 763.0C1121.6 757.2 1133.6 746.8 1141.1 739.9C1148.7 733.0 1160.3 722.9 1167.1 717.5C1173.8 712.1 1183.4 703.8 1188.4 699.1C1198.9 689.1 1208.3 681.0 1219.0 672.5C1223.1 669.2 1230.6 662.7 1235.5 658.0C1240.5 653.3 1251.2 643.9 1259.5 637.0C1267.7 630.1 1278.0 621.1 1282.5 616.9C1286.9 612.8 1295.2 605.2 1301.0 600.2C1306.8 595.1 1316.0 586.9 1321.5 582.0C1351.9 554.5 1369.9 545.8 1396.5 545.6C1447.3 545.4 1484.0 587.1 1485.7 647.3C1487.5 706.0 1468.6 740.8 1407.5 791.5C1402.3 795.8 1377.7 816.7 1363.8 828.5C1361.3 830.7 1352.1 838.8 1343.4 846.5C1334.7 854.2 1324.6 863.0 1321.0 866.0C1317.3 869.0 1305.4 879.4 1294.4 889.0C1283.4 898.6 1269.0 911.0 1262.5 916.5C1255.9 922.0 1243.8 932.6 1235.5 940.0C1227.3 947.5 1216.0 957.1 1210.5 961.5C1205.0 965.9 1194.7 974.9 1187.5 981.5C1180.3 988.1 1167.8 999.1 1159.6 1005.9C1151.5 1012.8 1140.2 1022.5 1134.6 1027.5C1129.1 1032.5 1116.5 1043.5 1106.6 1052.0C1096.8 1060.5 1082.8 1072.7 1075.5 1079.0C1068.2 1085.3 1056.0 1095.9 1048.4 1102.5C1040.7 1109.1 1032.9 1115.9 1030.9 1117.5C1028.9 1119.2 1019.1 1127.7 1009.1 1136.5C961.7 1178.0 937.4 1197.0 918.5 1207.1C916.3 1208.3 912.2 1210.7 909.5 1212.5C902.7 1217.0 894.7 1221.5 887.5 1224.9C857.5 1239.2 841.7 1245.7 824.0 1251.0C818.2 1252.8 809.0 1255.7 803.5 1257.6C793.2 1261.0 778.3 1264.6 762.5 1267.4C757.5 1268.3 751.2 1269.5 748.5 1270.1C738.5 1272.1 711.7 1274.6 686.5 1276.0C658.6 1277.5 417.4 1277.1 390.5 1275.5ZM2212.7 1173.4C2196.8 1172.8 2182.4 1171.9 2180.7 1171.6C2178.9 1171.2 2172.3 1170.3 2166.0 1169.4C2150.2 1167.4 2136.7 1164.5 2125.8 1160.9C2120.7 1159.3 2113.6 1157.0 2110.0 1155.9C2082.4 1147.2 2062.9 1135.5 2037.2 1112.1C2003.4 1081.4 1979.6 1029.7 1974.0 975.0C1973.4 969.2 1972.5 961.8 1971.9 958.5C1971.2 954.5 1970.7 902.4 1970.4 801.5C1970.2 718.5 1969.8 650.0 1969.5 649.3C1969.2 648.4 1956.7 648.0 1918.8 647.7C1870.6 647.4 1868.2 647.3 1860.5 645.2C1836.5 638.5 1823.9 624.6 1819.5 599.9C1817.4 587.6 1817.4 528.0 1819.6 515.5C1822.7 497.3 1831.6 484.6 1846.1 477.7C1865.5 468.5 1869.4 468.0 1923.6 468.0C1957.7 468.0 1968.0 467.7 1968.8 466.8C1969.4 465.9 1970.0 442.1 1970.3 399.5C1970.8 326.3 1970.9 325.3 1977.5 311.2C1985.1 295.0 1999.1 285.2 2020.5 280.9C2032.3 278.5 2137.5 278.9 2145.5 281.3C2164.9 287.2 2173.0 292.3 2180.1 303.3C2189.2 317.3 2189.6 321.3 2189.9 403.0C2190.1 444.9 2190.5 465.9 2191.2 466.7C2192.0 467.7 2204.7 468.0 2250.9 468.0C2318.3 468.0 2342.7 469.0 2354.5 472.1C2376.2 477.7 2388.1 488.8 2394.6 509.5C2397.5 518.6 2397.5 594.7 2394.6 606.0C2389.1 627.7 2375.5 640.5 2352.5 645.6C2344.1 647.4 2336.8 647.6 2231.2 648.3C2197.6 648.5 2191.8 648.7 2191.0 650.0C2189.6 652.2 2189.7 930.0 2191.1 939.3C2195.6 969.6 2208.3 986.2 2232.2 992.8C2239.5 994.8 2291.6 995.2 2335.5 993.6C2354.2 992.9 2361.1 993.0 2366.5 994.0C2393.3 999.0 2409.4 1012.6 2414.7 1034.4C2417.1 1044.1 2417.7 1109.3 2415.5 1120.3C2409.9 1148.5 2393.7 1162.6 2362.5 1166.5C2359.8 1166.8 2352.6 1167.7 2346.5 1168.5C2324.2 1171.4 2316.9 1172.0 2294.4 1173.0C2255.2 1174.6 2242.4 1174.7 2212.7 1173.4ZM2918.5 1157.9C2887.8 1157.4 2878.1 1157.0 2872.9 1155.7C2847.1 1149.4 2835.9 1137.8 2829.4 1110.5C2827.9 1104.1 2827.8 1088.6 2827.9 929.3C2828.0 831.5 2828.5 750.7 2829.0 744.8C2832.8 702.3 2836.7 684.0 2848.8 652.5C2854.8 636.8 2864.9 617.1 2874.0 603.0C2874.6 602.2 2875.3 600.9 2875.7 600.1C2882.9 584.6 2924.5 541.5 2947.2 525.9C2970.9 509.6 2979.8 504.5 2997.8 496.2C3019.4 486.3 3027.8 483.3 3047.5 478.4C3058.5 475.7 3067.1 473.3 3071.0 471.9C3079.2 469.0 3121.5 463.5 3147.5 462.0C3230.6 457.2 3312.9 469.1 3365.4 493.6C3392.2 506.1 3399.4 510.0 3409.1 517.1C3414.3 520.8 3422.1 526.4 3426.5 529.4C3442.8 540.7 3461.6 559.5 3481.1 584.0C3494.5 600.8 3506.4 622.7 3516.5 649.0C3521.8 662.6 3528.1 686.8 3531.4 705.5C3536.4 734.3 3536.3 729.5 3536.1 923.4C3535.9 1120.1 3536.2 1108.8 3530.8 1123.0C3524.6 1139.2 3511.9 1150.0 3493.2 1155.2C3485.9 1157.2 3482.9 1157.4 3431.7 1157.7C3379.1 1158.1 3375.5 1158.0 3360.0 1154.9C3340.4 1151.1 3325.0 1136.1 3318.8 1115.1C3315.3 1103.0 3315.0 1085.6 3315.6 934.7C3316.3 780.3 3316.0 768.2 3311.9 748.0C3304.4 711.4 3286.7 687.1 3257.9 673.6C3229.0 660.2 3200.9 655.9 3161.4 659.0C3135.9 661.0 3111.5 669.0 3092.6 681.5C3074.4 693.6 3055.5 723.6 3049.9 749.4C3046.6 764.2 3046.2 789.3 3046.7 948.0C3047.0 1090.8 3047.0 1096.9 3045.1 1107.7C3039.6 1139.9 3019.8 1156.0 2983.5 1157.6C2964.0 1158.5 2957.1 1158.5 2918.5 1157.9ZM4528.5 1157.9C4485.9 1157.4 4482.0 1157.2 4475.9 1155.3C4458.9 1150.0 4446.0 1139.3 4440.6 1126.0C4433.6 1108.7 4434.0 1129.4 4434.0 815.8C4434.0 518.0 4433.8 528.4 4438.3 514.0C4443.9 495.8 4458.5 482.6 4478.4 477.5C4495.5 473.2 4585.5 472.6 4603.9 476.8C4630.0 482.7 4645.5 498.5 4649.5 523.3C4650.6 529.9 4650.1 1101.9 4649.0 1108.0C4643.5 1139.6 4625.7 1155.9 4594.5 1157.6C4578.8 1158.5 4573.9 1158.5 4528.5 1157.9ZM2556.5 1156.1C2531.7 1150.7 2519.1 1139.8 2512.9 1118.3C2509.2 1105.4 2509.0 1088.9 2509.4 803.5C2509.8 526.5 2509.8 526.5 2512.0 518.5C2518.5 494.7 2535.4 480.2 2561.5 476.0C2574.5 473.9 2662.7 473.4 2676.4 475.4C2704.3 479.5 2721.8 493.9 2727.4 517.5C2729.0 524.0 2729.1 547.3 2728.8 818.0L2728.5 1111.5L2725.5 1120.0C2718.7 1138.8 2707.1 1149.1 2685.9 1155.3C2675.3 1158.3 2569.7 1159.0 2556.5 1156.1ZM3697.5 1157.4C3665.9 1154.6 3648.9 1140.2 3643.0 1111.2C3640.9 1100.9 3640.9 1100.9 3641.0 669.5C3641.0 201.0 3640.7 231.0 3646.2 216.1C3652.3 199.9 3667.3 187.5 3687.1 182.5C3695.1 180.5 3750.1 178.7 3779.5 179.6C3831.7 181.1 3850.3 193.1 3857.2 229.9C3857.9 233.7 3858.3 315.7 3858.5 484.3C3858.6 673.0 3859.0 733.4 3859.9 734.3C3860.8 735.2 3870.7 725.6 3902.3 693.6C3971.2 623.7 4094.0 500.8 4103.4 492.2C4116.7 480.0 4131.7 472.9 4151.4 469.5C4164.5 467.3 4307.0 467.3 4320.8 469.5C4343.4 473.2 4353.9 483.1 4354.8 501.5C4355.3 512.6 4354.1 517.5 4349.1 523.7C4341.6 533.0 4296.2 578.1 4221.1 650.9C4192.8 678.4 4159.5 710.7 4129.5 740.0C4118.5 750.8 4104.8 764.0 4099.0 769.5C4086.0 781.9 4075.0 793.8 4075.0 795.4C4075.0 797.4 4084.7 809.7 4091.5 816.5C4103.0 828.0 4139.2 867.7 4175.4 908.4C4200.9 937.2 4223.4 962.1 4224.4 962.8C4225.0 963.2 4229.8 968.2 4235.0 974.0C4240.2 979.7 4253.3 993.9 4264.0 1005.5C4274.7 1017.1 4293.4 1037.5 4305.5 1050.9C4317.6 1064.4 4330.9 1079.1 4335.1 1083.6C4353.0 1103.1 4355.5 1107.9 4355.5 1122.0C4355.4 1133.4 4354.2 1137.0 4347.9 1145.1C4344.8 1149.1 4336.1 1154.0 4328.5 1156.1C4319.9 1158.5 4147.9 1158.1 4138.8 1155.7C4117.4 1150.0 4109.5 1144.0 4079.7 1110.7C4056.6 1084.8 4054.7 1082.7 4037.0 1063.4C4021.5 1046.5 4005.9 1029.2 3982.3 1002.5C3976.7 996.1 3965.9 984.3 3958.3 976.2C3950.7 968.1 3938.3 954.8 3930.8 946.5C3903.0 915.9 3902.7 915.6 3900.5 916.8C3899.4 917.4 3889.4 927.0 3878.3 938.2L3858.1 958.5L3858.0 1027.5C3857.9 1113.1 3857.6 1117.0 3848.5 1131.0C3840.1 1144.0 3830.8 1150.7 3814.9 1155.2C3807.8 1157.3 3805.2 1157.4 3754.5 1157.5C3725.3 1157.6 3699.7 1157.6 3697.5 1157.4ZM4521.5 412.6C4475.4 404.9 4438.6 376.3 4424.3 337.0C4418.2 320.3 4417.5 315.6 4417.5 291.5C4417.6 268.6 4418.0 265.6 4423.3 249.9C4433.5 220.1 4462.6 190.1 4491.7 179.7C4496.0 178.1 4507.0 174.4 4511.5 173.0C4531.4 166.8 4562.6 168.2 4587.6 176.4C4644.2 195.1 4679.7 256.2 4667.4 314.1C4663.3 333.6 4658.1 347.3 4650.3 358.5C4630.4 387.4 4603.2 405.6 4570.7 411.6C4559.3 413.7 4531.6 414.3 4521.5 412.6ZM2607.0 412.4C2551.4 405.6 2507.1 364.2 2497.9 310.5C2491.3 272.0 2504.0 234.4 2533.7 204.4C2560.8 177.0 2606.8 163.3 2648.0 170.3C2673.0 174.7 2697.1 186.0 2713.8 201.5C2752.1 237.0 2762.5 297.1 2739.0 346.5C2723.8 378.3 2689.4 403.7 2652.3 410.5C2643.8 412.1 2614.4 413.3 2607.0 412.4ZM1336.5 402.5C1289.7 395.5 1253.2 377.1 1218.9 343.0C1197.2 321.5 1186.1 304.6 1174.7 275.5C1163.7 247.4 1162.5 240.2 1162.5 203.5C1162.5 172.1 1162.4 173.1 1167.6 152.5C1170.9 139.5 1177.7 123.4 1188.0 104.5C1197.5 86.9 1228.2 54.4 1245.8 43.3C1248.9 41.3 1253.8 38.3 1256.5 36.5C1268.6 28.8 1294.2 17.0 1305.0 14.3C1366.9 -1.4 1425.1 5.5 1471.3 33.9C1503.1 53.4 1512.0 61.9 1539.3 98.4C1546.8 108.3 1561.0 140.5 1564.5 155.6C1570.1 179.1 1571.7 210.5 1568.4 231.4C1554.2 322.9 1479.6 393.4 1387.0 403.0C1373.9 404.3 1347.3 404.1 1336.5 402.5Z";

/**
 * Full Tinki brand lockup (mark + wordmark SVG).
 */
export function TinkiBrand({
  size = "md",
  to = "/",
  onNavigate,
}: {
  size?: "sm" | "md" | "lg";
  to?: "/" | "/dashboard";
  onNavigate?: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const { active, apply, saving } = useWebsiteAppearance();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const hovering = useRef(false);
  function cancelClose() {
    window.clearTimeout(timer.current);
  }
  useEffect(() => cancelClose, []);
  function leave(event: React.PointerEvent) {
    if (event.pointerType === "mouse" && hovering.current) {
      cancelClose();
      timer.current = window.setTimeout(() => setOpen(false), 180);
    }
  }
  const label = t("Website appearance");

  const iconSize = size === "lg" ? "h-9 w-9" : size === "sm" ? "h-7 w-7" : "h-8 w-8";

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        cancelClose();
        hovering.current = false;
        setOpen(next);
      }}
    >
      <PopoverAnchor asChild>
        <span
          onPointerEnter={(event) => {
            cancelClose();
            if (event.pointerType === "mouse" && !open) {
              hovering.current = true;
              setOpen(true);
            }
          }}
          onPointerLeave={leave}
          className="group/brand inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap select-none"
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={label}
              className="brand-picker -m-1.5 inline-grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-xl focus-visible:ring-2 focus-visible:ring-ring"
            >
              <TinkiEmblem
                className={`${iconSize} shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/brand:-rotate-6 group-hover/brand:scale-105`}
              />
            </button>
          </PopoverTrigger>
          <Link
            activeOptions={{ exact: true }}
            to={to}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="inline-flex min-h-11 items-center rounded focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandWordmark size={size} />
          </Link>
        </span>
      </PopoverAnchor>
      <PopoverContent
        aria-label={label}
        side={
          typeof window !== "undefined" && window.innerWidth < 520
            ? "bottom"
            : typeof document !== "undefined" && document.documentElement.dir === "rtl"
              ? "left"
              : "right"
        }
        collisionPadding={8}
        sideOffset={6}
        onPointerEnter={cancelClose}
        onPointerLeave={leave}
        onOpenAutoFocus={(event) => {
          if (hovering.current) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (hovering.current) event.preventDefault();
        }}
        onKeyDown={() => {
          hovering.current = false;
          cancelClose();
        }}
        className="z-[100] flex w-fit rounded-full p-1 shadow-lg"
      >
        {websiteThemes.map(({ id, name }) => (
          <button
            type="button"
            key={id}
            aria-label={t(name)}
            title={t(name)}
            aria-pressed={active === id}
            disabled={saving}
            className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              setOpen(false);
              apply(id).catch(() =>
                toast.error(t("Could not save the website theme. Please try again.")),
              );
            }}
          >
            <span
              className={
                active === id
                  ? "rounded-full ring-2 ring-foreground ring-offset-2 ring-offset-popover"
                  : "rounded-full ring-1 ring-border"
              }
            >
              <span
                data-website-theme={id}
                className="grid size-7 place-items-center rounded-full border-[5px] border-primary bg-background text-foreground"
              >
                {active === id && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </span>
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function BrandWordmark({
  size = "md",
  inheritColor = false,
  interactive = true,
  className = "",
}: {
  size?: "xs" | "sm" | "md" | "lg";
  inheritColor?: boolean;
  interactive?: boolean;
  className?: string;
}) {
  const logoHeight =
    size === "lg"
      ? "h-7 sm:h-8"
      : size === "sm"
        ? "h-6"
        : size === "xs"
          ? "h-[1.02em]"
          : "h-5 sm:h-7";

  return (
    <span
      dir="ltr"
      className={`${interactive ? "group/brand " : ""}inline-flex shrink-0 items-center whitespace-nowrap select-none ${
        inheritColor ? "text-current" : "text-foreground dark:text-slate-50"
      } ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        // The picker already supplies the emblem. Inline text uses the full lockup.
        viewBox={interactive ? "1790 0 2890 1283" : "0 0 4680 1283"}
        fill="currentColor"
        aria-hidden="true"
        className={`${logoHeight} w-auto shrink-0 overflow-hidden ${
          interactive
            ? "transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/brand:scale-[1.03]"
            : ""
        }`}
      >
        <path fillRule="evenodd" d={TINKI_LOGO_PATH} />
      </svg>
      <span className="sr-only">Tinki</span>
    </span>
  );
}

/**
 * Renders UI copy with every standalone "Tinki" word replaced inline by the SVG logo
 * while inheriting the surrounding typography color and scale.
 */
export function TinkiInlineText({
  text,
  logoClassName = "",
}: {
  text: string;
  logoClassName?: string;
}) {
  const tokens = splitTinkiBrandTokens(text);

  return (
    <>
      {tokens.map((token, index) =>
        token.type === "logo" ? (
          <BrandWordmark
            key={index}
            size="xs"
            inheritColor
            interactive={false}
            className={`align-[-0.14em] ${logoClassName}`}
          />
        ) : (
          <Fragment key={index}>{token.value}</Fragment>
        ),
      )}
    </>
  );
}
