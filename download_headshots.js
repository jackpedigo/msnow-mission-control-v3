const fs = require("fs");
const https = require("https");

const urls = [
  "https://pbs.twimg.com/profile_images/1874186073409982464/AEigJSNI_400x400.jpg",
  "https://static.politico.com/a8/a3/238f45bd4183afff2d2e676c6d39/vitali.jpg",
  "https://images.squarespace-cdn.com/content/v1/5ee11a33f3da1639258abee1/f5d5d67d-6792-4e62-b1ff-64200c653bf7/ANTONIAHEADSHOT.jpg",
  "https://static.wixstatic.com/media/d907f7_c104f4e7ba9d4f43aa8ff5ebb4923b14~mv2.jpg",
  "https://www.niemanlab.org/images/Brandy-Zadrozny-NBC-e1617924567299.jpeg",
  "https://deadline.com/wp-content/uploads/2025/08/Carol-Leonnig.jpg",
  "https://static-www.adweek.com/wp-content/uploads/sites/3/2023/08/david-noriega.png?w=591",
  "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_17/3646171/240423-david-rohde-vl-341p.jpg",
  "https://cdn.theorg.com/d925cff1-162d-4013-9aab-9be27fe1bdc0_medium.jpg",
  "https://npr.brightspotcdn.com/dims4/default/79e4230/2147483647/strip/true/crop/900x960+0+0/resize/880x939!/quality/90/?url=http%3A%2F%2Fnpr-brightspot.s3.amazonaws.com%2Flegacy%2Fsites%2Fkgou%2Ffiles%2F201309%2FErielleReshefHeadshot.jpg",
  "https://s3.amazonaws.com/media.mixrank.com/profilepic/669e65414425a5eea0ce97034dfc597c",
  "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_28/3654135/fallon-gallagher.jpg",
  "https://d2gjqh9j26unp0.cloudfront.net/profilepic/3c57ab9e4b57c611ed89a16f223874c7",
  "https://m.media-amazon.com/images/M/MV5BNDA4YjkyM2MtYjA0YS00MzIyLTgwYTEtNmU3ZmFkYWZiYjYwXkEyXkFqcGc@._V1_.jpg",
  "https://images.squarespace-cdn.com/content/v1/5f830c1555ee146855372c92/aaf9e1b7-d61a-4faa-8d24-26e0b72bb97b/IMG_9063.jpg",
  "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_31/3656895/240729-jake-traylor.jpg",
  "https://media.licdn.com/dms/image/v2/D4E03AQGW9aq9KfZfCg/profile-displayphoto-scale_200_200/B4EZsTLSbmKUAY-/0/1765553285554?e=2147483647&v=beta&t=FGk9FqVtve3x_mv19d5RgolCNXz52ASTi1dWDETsM4o",
  "https://media.muckrack.com/profile/images/9834734/julesjester.jpeg.256x256_q100_crop-smart.jpg",
  "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2025_30/3697598/250721-ken-dilanian-headshot.jpg",
  "https://yt3.googleusercontent.com/EHnl0pMP-pr-n9EV7-IINvZGbRy_8db0kUFF1KKdnNKE0KSOkacIXn-Q1-r22LqC5aJIpLCqJAA=s900-c-k-c0x00ffffff-no-rj",
  "https://politics.georgetown.edu/wp-content/uploads/sites/24/2023/11/Laura-Barron-Lopez-Headshot-e1701799772950.jpeg",
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRwGnhcF9XL_TQ1hLqhFq9J-kA8OQQOmw9hbw&s",
  "https://static.tvmaze.com/uploads/images/original_untouched/580/1450979.jpg",
  "https://eloncdn.blob.core.windows.net/eu3/sites/74/2022/04/Eaglin-TN.jpg",
  "https://media.licdn.com/dms/image/v2/D5603AQHiXAXzX2C6Mg/profile-displayphoto-shrink_200_200/profile-displayphoto-shrink_200_200/0/1682815048605?e=2147483647&v=beta&t=CT1lAtIR6sGjKgwMSLLSQbyg1KzzTANxJX-Hu6rdLXU",
  "https://pbs.twimg.com/profile_images/1820931379560845312/1z8VcFC8_400x400.jpg",
  "https://media-cldnry.s-nbcnews.com/image/upload/t_fit-1500w,f_auto,q_auto:best/newscms/2025_41/3707104/img_1017.jpg",
  "https://media.licdn.com/dms/image/v2/C5603AQFLRpKmbdgI1Q/profile-displayphoto-shrink_400_400/profile-displayphoto-shrink_400_400/0/1589238111556?e=2147483647&v=beta&t=EdC2n9_1hAo2CD9pjcQaAnNHZ0Tblq3KXIjWRD4sbLo",
  "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_35/3660422/240826-vaughn-hillyard.jpg",
  "https://e3.365dm.com/21/07/600x600/skynews-inzamam-rashid-correspondent_5439798.jpg",
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR47FnPWCjWcZ_fjx4GUY8-kvK1YnyJSrE-9g&s",
  "https://pbs.twimg.com/profile_images/1924475823525969920/OGQ8jOwQ_400x400.jpg",
  "https://pbs.twimg.com/profile_images/2037500233794404352/0Z-zZOjB_400x400.jpg",
  "https://carta.fiu.edu/kopenhavercenter/wp-content/uploads/sites/17/2018/03/Rosa-Flores-2-266x300.jpg",
  "https://media.muckrack.com/profile/images/10427116/will-mcduffie.jpeg.256x256_q100_crop-smart.jpg"
];

const headshots = [
  ["Akayla Gardner", "akayla-gardner.jpg", "https://pbs.twimg.com/profile_images/1874186073409982464/AEigJSNI_400x400.jpg"],
  ["Ali Vitali", "ali-vitali.jpg", "https://static.politico.com/a8/a3/238f45bd4183afff2d2e676c6d39/vitali.jpg"],
  ["Antonia Hylton", "antonia-hylton.jpg", "https://images.squarespace-cdn.com/content/v1/5ee11a33f3da1639258abee1/f5d5d67d-6792-4e62-b1ff-64200c653bf7/ANTONIAHEADSHOT.jpg"],
  ["Arielle Hixson", "arielle-hixson.jpg", "https://static.wixstatic.com/media/d907f7_c104f4e7ba9d4f43aa8ff5ebb4923b14~mv2.jpg"],
  ["Brandy Zadrozny", "brandy-zadrozny.jpg", "https://www.niemanlab.org/images/Brandy-Zadrozny-NBC-e1617924567299.jpeg"],
  ["Carol Leonnig", "carol-leonnig.jpg", "https://deadline.com/wp-content/uploads/2025/08/Carol-Leonnig.jpg"],
  ["David Noriega", "david-noriega.png", "https://static-www.adweek.com/wp-content/uploads/sites/3/2023/08/david-noriega.png?w=591"],
  ["David Rohde", "david-rohde.jpg", "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_17/3646171/240423-david-rohde-vl-341p.jpg"],
  ["David Parkinson", "david-parkinson.jpg", "https://cdn.theorg.com/d925cff1-162d-4013-9aab-9be27fe1bdc0_medium.jpg"],
  ["Erielle Reshef", "erielle-reshef.jpg", "https://npr.brightspotcdn.com/dims4/default/79e4230/2147483647/strip/true/crop/900x960+0+0/resize/880x939!/quality/90/?url=http%3A%2F%2Fnpr-brightspot.s3.amazonaws.com%2Flegacy%2Fsites%2Fkgou%2Ffiles%2F201309%2FErielleReshefHeadshot.jpg"],
  ["Eugene Daniels", "eugene-daniels.jpg", "https://s3.amazonaws.com/media.mixrank.com/profilepic/669e65414425a5eea0ce97034dfc597c"],
  ["Fallon Gallagher", "fallon-gallagher.jpg", "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_28/3654135/fallon-gallagher.jpg"],
  ["Ines de la Cuetara", "ines-de-la-cuetara.jpg", "https://d2gjqh9j26unp0.cloudfront.net/profilepic/3c57ab9e4b57c611ed89a16f223874c7"],
  ["Jackie Alemany", "jackie-alemany.jpg", "https://m.media-amazon.com/images/M/MV5BNDA4YjkyM2MtYjA0YS00MzIyLTgwYTEtNmU3ZmFkYWZiYjYwXkEyXkFqcGc@._V1_.jpg"],
  ["Jacob Soboroff", "jacob-soboroff.jpg", "https://images.squarespace-cdn.com/content/v1/5f830c1555ee146855372c92/aaf9e1b7-d61a-4faa-8d24-26e0b72bb97b/IMG_9063.jpg"],
  ["Jake Traylor", "jake-traylor.jpg", "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_31/3656895/240729-jake-traylor.jpg"],
  ["Josh Einiger", "josh-einiger.jpg", "https://media.licdn.com/dms/image/v2/D4E03AQGW9aq9KfZfCg/profile-displayphoto-scale_200_200/B4EZsTLSbmKUAY-/0/1765553285554?e=2147483647&v=beta&t=FGk9FqVtve3x_mv19d5RgolCNXz52ASTi1dWDETsM4o"],
  ["Julia Jester", "julia-jester.jpg", "https://media.muckrack.com/profile/images/9834734/julesjester.jpeg.256x256_q100_crop-smart.jpg"],
  ["Ken Dilanian", "ken-dilanian.jpg", "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2025_30/3697598/250721-ken-dilanian-headshot.jpg"],
  ["Kevin Frey", "kevin-frey.jpg", "https://yt3.googleusercontent.com/EHnl0pMP-pr-n9EV7-IINvZGbRy_8db0kUFF1KKdnNKE0KSOkacIXn-Q1-r22LqC5aJIpLCqJAA=s900-c-k-c0x00ffffff-no-rj"],
  ["Laura Barrón-López", "laura-barron-lopez.jpg", "https://politics.georgetown.edu/wp-content/uploads/sites/24/2023/11/Laura-Barron-Lopez-Headshot-e1701799772950.jpeg"],
  ["Lisa Rubin", "lisa-rubin.jpg", "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRwGnhcF9XL_TQ1hLqhFq9J-kA8OQQOmw9hbw&s"],
  ["Marc Santia", "marc-santia.jpg", "https://static.tvmaze.com/uploads/images/original_untouched/580/1450979.jpg"],
  ["Maya Eaglin", "maya-eaglin.jpg", "https://eloncdn.blob.core.windows.net/eu3/sites/74/2022/04/Eaglin-TN.jpg"],
  ["Moses Small", "moses-small.jpg", "https://media.licdn.com/dms/image/v2/D5603AQHiXAXzX2C6Mg/profile-displayphoto-shrink_200_200/profile-displayphoto-shrink_200_200/0/1682815048605?e=2147483647&v=beta&t=CT1lAtIR6sGjKgwMSLLSQbyg1KzzTANxJX-Hu6rdLXU"],
  ["Mychael Schnell", "mychael-schnell.jpg", "https://pbs.twimg.com/profile_images/1820931379560845312/1z8VcFC8_400x400.jpg"],
  ["Nnamdi Egwuonwu", "nnamdi-egwuonwu.jpg", "https://media-cldnry.s-nbcnews.com/image/upload/t_fit-1500w,f_auto,q_auto:best/newscms/2025_41/3707104/img_1017.jpg"],
  ["Priya Sridhar", "priya-sridhar.jpg", "https://media.licdn.com/dms/image/v2/C5603AQFLRpKmbdgI1Q/profile-displayphoto-shrink_400_400/profile-displayphoto-shrink_400_400/0/1589238111556?e=2147483647&v=beta&t=EdC2n9_1hAo2CD9pjcQaAnNHZ0Tblq3KXIjWRD4sbLo"],
  ["Vaughn Hillyard", "vaughn-hillyard.jpg", "https://media-cldnry.s-nbcnews.com/image/upload/newscms/2024_35/3660422/240826-vaughn-hillyard.jpg"],
  ["Inzamam Rashid", "inzamam-rashid.jpg", "https://e3.365dm.com/21/07/600x600/skynews-inzamam-rashid-correspondent_5439798.jpg"],
  ["Alex Tabet", "alex-tabet.jpg", "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR47FnPWCjWcZ_fjx4GUY8-kvK1YnyJSrE-9g&s"],
  ["Jillian Frankel", "jillian-frankel.jpg", "https://pbs.twimg.com/profile_images/1924475823525969920/OGQ8jOwQ_400x400.jpg"],
  ["Laura Haefeli", "laura-haefeli.jpg", "https://pbs.twimg.com/profile_images/2037500233794404352/0Z-zZOjB_400x400.jpg"],
  ["Rosa Flores", "rosa-flores.jpg", "https://carta.fiu.edu/kopenhavercenter/wp-content/uploads/sites/17/2018/03/Rosa-Flores-2-266x300.jpg"],
  ["Will McDuffie", "will-mcduffie.jpg", "https://media.muckrack.com/profile/images/10427116/will-mcduffie.jpeg.256x256_q100_crop-smart.jpg"]
];

if (!fs.existsSync("headshots")) {
  fs.mkdirSync("headshots");
}

urls.forEach((url, i) => {

   const name = url.split("/").pop().split("?")[0];
    const file = fs.createWriteStream(`headshots/${name}`);

  https.get(url, (response) => {
    response.pipe(file);
    file.on("finish", () => {
      file.close();
      console.log("Downloaded", url);
    });
  });
});