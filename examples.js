window.LAUNCH_EXAMPLES = {
  "northstar": {
    "csv": "Purchase,Customer,Total,Currency\nN-100,ava@example.test,19.95,usd\nN-101,liam@example.test,900,INR\nN-102,maya@example.test,4.1,EUR\nN-103,not-an-email,14.10,USD\nN-104,alex@example.test,5.001,GBP\nN-105,tara@example.test,10,ZZZ\n",
    "mapping": {
      "order_id": "Purchase",
      "email": "Customer",
      "amount": "Total",
      "currency": "Currency"
    }
  },
  "rivermill": {
    "csv": "contact,iso,invoice_no,gross\nravi@example.test,INR,N-100,800.05\nzoe@example.test,GBp,R-201,12\nnoah@example.test,EUR,R-202,2.20\nmina@example.test,EUR,R-203,5.50\njade@example.test,EUR,R-203,7.00\nmira@example.test,USD,,23\n",
    "mapping": {
      "order_id": "invoice_no",
      "email": "contact",
      "amount": "gross",
      "currency": "iso"
    }
  }
};
