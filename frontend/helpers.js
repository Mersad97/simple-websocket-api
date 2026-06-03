// export const messegeHandler = (socket, clientID) => {
//   //   console.log("messegeHandler");
//   //   console.log("t", socket);
//   //   console.log("messegeHandler", socket.data, typeof socket.data);

//   //   if (socket.data == "first login success") {
//   //     document.querySelector(".firstLogin").remove();
//   //     return;
//   //   }
//   let data;
//   try {
//     data = JSON.parse(socket.data);
//   } catch (error) {
//     console.log(error);
//     return;
//   }
//   if (data.message == "first login success" && !clientID) {
//     document.querySelector(".firstLogin").remove();
//     alert("logined successfully");
//     return data.id;
//   }
// };

// export const firstButtonHandler = (e) => {
//   e.preventDefault();
//   console.log("firstButtonHandler");
// };
